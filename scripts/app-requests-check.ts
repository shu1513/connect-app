/**
 * Testing tool: asks the app running on this computer for a host's requests the way the phone app
 * does, and checks them (plans/45-phone-apps/07-a-hosts-requests.md): the list of waiting
 * requests and what a host may know about each person asking; one request as the host sees it;
 * accepting and declining, with the same call, busy time, passed-over requests and emails as the
 * website's own functions give; every refusal; the host's private note; and blocking.
 *
 * It needs Stripe's test key only because the booking functions ask for it (it saves no card and
 * holds nothing). It empties the table of attempt limits as it goes, so it only runs against a
 * database made for checking (its name must end in "_check"). It removes what it made.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/app-requests-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import http from "node:http";
import { and, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { HOST_ID_WORDS } from "../src/lib/safety/identity-words";
import { APP_ORIGIN } from "../src/lib/auth-rules";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import type { AppBooking, AppNoteSaved, AppRequests, Refusal } from "../src/lib/app-door/types";
import { NOTE_MAX } from "../src/lib/people/note-rules";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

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
  await db.delete(schema.rateLimit);
  const B = await import("../src/lib/booking/bookings");

  const now = new Date();
  const made: string[] = [];
  /** Signs up the app's way, confirms the email in a browser, finishes "18 and terms" (pretended), and signs in the app's way. */
  async function newPerson(name: string) {
    const person = { name: `Asker ${name} ${RUN}`, email: `appreq-${RUN}-${name}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() as Jar };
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
  /** A person who never signs in here, written straight to the database, with a passed identity check (pretended). */
  async function person(name: string) {
    const id = `ar-${RUN}-${name}`;
    const email = `appreq-${RUN}-${name}@example.test`;
    await db.insert(schema.user).values({ id, name: `Person ${name} ${RUN}`, email, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/Chicago" });
    await db.insert(schema.identityChecks).values({ userId: id, stripeSessionId: `vs_check_${RUN}_${name}`, status: "verified", adult: true, checkedAt: now });
    made.push(id);
    return { id, name: `Person ${name} ${RUN}`, email };
  }
  /** Makes someone a host with free calls, a page open to everyone and a calendar open all week. */
  async function asHost<T extends { id: string }>(who: T, name: string, displayName: string) {
    const handle = `ar${RUN}${name}`.toLowerCase();
    await db.insert(schema.hostProfiles).values({ userId: who.id, handle, handleKey: handle, displayName, pricePer15Cents: 0, status: "approved", usConfirmedAt: now });
    // A host needs a passed ID check to accept a call or use "Available now", a membership, a kept time or a project (plans/82): pretended here.
    await db.insert(schema.identityChecks).values({ userId: who.id, stripeSessionId: `vs_host_${who.id}`, status: "verified", adult: true, verifiedName: "Check Host", checkedAt: new Date() });
    await db.insert(schema.hostCalendars).values({ userId: who.id, timeZone: "America/Chicago", lengths: "15,30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 2, breakMinutes: 5 });
    await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId: who.id, weekday, startMinute: 0, endMinute: 1440 })));
    await db.insert(schema.hostSettings).values({ userId: who.id });
    return { ...who, handle, displayName };
  }
  /** A request made by the website's own function, as a customer's browser would make it. */
  const ask = async (customer: { id: string; name: string; email: string }, hostId: string, startsAt: Date, note = "") =>
    (await B.askForCall({ customer, hostId, startsAt, lengthMinutes: 30, note, requestKey: randomUUID(), agreedToCardTerms: false, seen: { pricePer15Cents: 0, freeCancelMinutes: 0 }, now: new Date() })).booking;
  const timesOf = async (hostId: string) => B.openTimes((await B.offerOf(hostId))!, 30, new Date());
  const row = async (id: string) => (await db.select().from(schema.bookings).where(eq(schema.bookings.id, id)))[0];
  const list = async (jar?: Jar) => {
    const reply = await asApp("/api/app/requests", { jar });
    return { reply, body: reply.status === 200 ? (reply.json as AppRequests) : null };
  };
  const requestPage = async (id: string, jar?: Jar) => {
    const reply = await asApp(`/api/app/bookings/${id}`, { jar });
    return { reply, body: reply.status === 200 ? (reply.json as AppBooking) : null };
  };
  const step = (id: string, name: string, jar?: Jar, body: unknown = {}) => asApp(`/api/app/bookings/${id}/${name}`, { jar, body });
  const busyOf = async (userId: string) => db.select().from(schema.busyEntries).where(eq(schema.busyEntries.userId, userId));
  const emailsTo = async (to: string, subjectPart: string) => (await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, to), like(schema.emailOutbox.subject, `%${subjectPart}%`)))).length;
  const everyRequest = (body: AppRequests | null) => body?.groups.flatMap((group) => group.requests) ?? [];
  /** Whether this host's list was really read, and none of these requests is on it. (A list that could not be read proves nothing.) */
  const notOnList = async (jar: Jar, ...ids: string[]) => {
    const { reply, body } = await list(jar);
    return reply.status === 200 && body !== null && !everyRequest(body).some((request) => ids.includes(request.id));
  };

  try {
    const hana = await asHost(await newPerson("hana"), "hana", `Hana Answers ${RUN}`);
    const other = await asHost(await newPerson("other"), "other", `Other Host ${RUN}`);
    const cust = await newPerson("cust");
    await db.insert(schema.identityChecks).values({ userId: cust.id, stripeSessionId: `vs_check_${RUN}_cust`, status: "verified", adult: true, checkedAt: now });
    const [ann, ben, cy, dee, eve] = await Promise.all(["ann", "ben", "cy", "dee", "eve"].map((name) => person(name)));
    const times = await timesOf(hana.id);
    if (times.length < 60) throw new Error(`Too few open times to check with: ${times.length}.`);
    let used = 0;
    const next = () => times[4 + used++ * 3];

    // ----------------------------------------------------------------------
    console.log("\n1. The list of waiting requests");
    const sameTime = next();
    const annAsk = await ask(ann, hana.id, sameTime, "About my garden.");
    const benAsk = await ask(ben, hana.id, sameTime);
    const cyAsk = await ask(cy, hana.id, next(), "A question about bread.");
    const custAsk = await ask({ id: cust.id, name: cust.name, email: cust.email }, hana.id, next(), "Hello from the app's customer.");
    {
      check("nobody signed in, and a browser, get nothing", refusal((await list()).reply) === "not_signed_in" && refusal(await asBrowser("/api/app/requests", { jar: hana.jar })) === "not_the_app");
      const empty = await list(cust.jar);
      check("someone nobody has asked has an empty list, and is told so", empty.reply.status === 200 && empty.body?.groups.length === 0 && empty.body.empty === "Nothing is waiting for your answer." && empty.body.title === "Requests for calls (0)");
      // Newest first (plans/69-home-page-in-order.md, choice E): the time whose latest request is the newest comes first.
      // Ben, who asked last, asked for the earliest of the three times; Cy asked before the app's customer. Inside a time
      // (plans/100-regulars-first-on-requests.md): whoever has had the most calls with her, and here, where neither has had one, whoever asked first: Ann.
      for (const [id, minutesAgo] of [[annAsk.id, 4], [cyAsk.id, 3], [custAsk.id, 2], [benAsk.id, 1]] as const) await db.update(schema.bookings).set({ requestedAt: new Date(now.getTime() - minutesAgo * 60_000) }).where(eq(schema.bookings.id, id));
      const { reply, body } = await list(hana.jar);
      check("the host's list: its title, no lines of explanation under it, and how often to ask again", reply.status === 200 && body?.title === "Requests for calls (4)" && body.empty === null && body.intro.length === 0 && body.refreshSeconds > 0, JSON.stringify(body).slice(0, 160));
      check("it has exactly the parts the app knows, and is not kept on the way", keys(body) === "empty,groups,intro,refreshSeconds,title" && String(reply.headers["cache-control"]).includes("no-store"), keys(body));
      check("grouped by the time asked for, the time with the newest request first; a time two people asked for is one group and says so, and of two new people the one who asked first is first", body?.groups.length === 3 && body.groups[0].startsAt === sameTime.toISOString() && body.groups[0].requests.map((request) => request.id).join() === [annAsk.id, benAsk.id].join() && body.groups[0].many === "2 people asked for this time. Choose one." && body.groups[1].many === null && body.groups[1].requests[0].id === custAsk.id && body.groups[2].requests[0].id === cyAsk.id, body?.groups.map((group) => group.requests.map((request) => request.name.split(" ")[0]).join("+")).join(" | "));
      const one = everyRequest(body).find((request) => request.id === annAsk.id);
      check("one request: who, how long, the price, by when", one?.name === ann.name && one.minutes === 30 && one.price === "free" && one.line === "30 minutes, free" && one.amount === null && one.kind === "booked" && one.respondBy === annAsk.respondBy?.toISOString());
      check("and what the host may know: no rating yet (said in words), ID confirmed, what they wrote", one?.known === true && one.rating === null && one.ratingWords === "Rating: New" && one.idConfirmed === true && one.words === "About my garden." && one.note === null && one.photoId === null);
      check("and that the two have not talked before: no calls, and no day of a last one", one?.callsBefore === 0 && one.lastCallAt === null);
      check("each request has exactly the parts the app knows", keys(one) === "accounts,amount,answer,callsBefore,id,idConfirmed,kind,known,lastCallAt,line,minutes,name,note,photoId,price,rating,ratingWords,respondBy,words" && one?.answer.kind === "booked" && one.answer.accept === "Accept" && one.answer.sure.length === 3, keys(one));
      check("no account id and no email address travels", !reply.text.includes(ann.id) && !reply.text.includes(hana.id) && !reply.text.includes("@example.test"));
      const web = await asBrowser("/host/requests", { jar: hana.jar });
      check("the website's page says the same sentences, from the same place", web.status === 200 && web.text.includes("2 people asked for this time. Choose one.") && web.text.includes("Rating: New") && web.text.includes("Requests for calls (") && web.text.includes(ann.name), `${web.status}`);

      // Plans/100: Ben has had one call with her (both joined it). He now stands first for the time he shares with Ann,
      // though Ann asked first, and his request says so, in the app and on the website. Ann's says nothing of the kind.
      {
        const beganAt = new Date(now.getTime() - 3 * 24 * 60 * 60_000);
        const [before] = await db.insert(schema.calls).values({ hostId: hana.id, customerId: ben.id, startsAt: beganAt, endsAt: new Date(beganAt.getTime() + 30 * 60_000), roomName: `appreq-${RUN}-before`, closedAt: new Date(beganAt.getTime() + 31 * 60_000) }).returning();
        const [beforeBooking] = await db
          .insert(schema.bookings)
          .values({ hostId: hana.id, customerId: ben.id, startsAt: before.startsAt, endsAt: before.endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, stage: "accepted", requestKey: randomUUID(), callId: before.id })
          .returning();
        await db.insert(schema.attendanceEvents).values([hana.id, ben.id].map((id) => ({ provider: "appreqcheck", providerEventId: randomUUID(), callId: before.id, type: "participant_joined", participantIdentity: id, providerTime: beganAt, payload: "{}" })));
        const after = await list(hana.jar);
        const first = after.body?.groups[0].requests ?? [];
        check("someone she has had a call with stands first for a time two people asked for, though the other asked first", first.map((request) => request.id).join() === [benAsk.id, annAsk.id].join(), first.map((request) => request.name.split(" ")[0]).join("+"));
        check("his request says how often they have talked and when last; the other's says nothing", first[0]?.callsBefore === 1 && first[0].lastCallAt === beganAt.toISOString() && first[1]?.callsBefore === 0 && first[1].lastCallAt === null, JSON.stringify([first[0]?.callsBefore, first[0]?.lastCallAt]));
        const site = await asBrowser("/host/requests", { jar: hana.jar });
        const order = [...site.text.matchAll(/data-request="([^"]+)"/g)].map((m) => m[1]);
        const inApp = everyRequest(after.body).map((request) => request.id);
        const rowOf = (id: string) => site.text.slice(site.text.indexOf(`data-request="${id}"`)).split("data-request=")[1] ?? "";
        check("the website's page has the same order as the app, for all of them", order.length === 4 && order.join() === inApp.join(), order.map((id) => id.slice(0, 4)).join());
        check("and the line stands in his row, and in no other", rowOf(benAsk.id).includes('data-calls-before="1"') && rowOf(benAsk.id).includes("1 call before, on") && site.text.split("data-calls-before=").length === 2 && !rowOf(annAsk.id).includes("data-calls-before"));
        // Taken away again: what follows was written for people who have never talked with her.
        await db.delete(schema.attendanceEvents).where(eq(schema.attendanceEvents.callId, before.id));
        await db.delete(schema.bookings).where(eq(schema.bookings.id, beforeBooking.id));
        await db.delete(schema.calls).where(eq(schema.calls.id, before.id));
      }

      // A request left over from a customer whose account is closed or paused, or across a block, before the step that
      // ends it has run: it is not on the list at all, nor in its number (plans/45-phone-apps/09a, decision 6). (Until
      // part 09a the list kept such a request with the customer's name; that expectation is turned round here.)
      await db.update(schema.user).set({ closedAt: now }).where(eq(schema.user.id, cy.id));
      await db.insert(schema.blocks).values({ blockerId: ben.id, blockedId: hana.id });
      const left = await list(hana.jar);
      const after = everyRequest(left.body);
      check("a request of a customer whose account is closed is not on the host's list, and nowhere in the answer", left.reply.status === 200 && left.body !== null && !after.some((request) => request.id === cyAsk.id) && !left.reply.text.includes(cy.name) && !left.reply.text.includes(cyAsk.id), left.reply.text.slice(0, 160));
      check("nor is one across a block, whoever blocked whom", left.reply.status === 200 && left.body !== null && !after.some((request) => request.id === benAsk.id) && !left.reply.text.includes(ben.name) && !left.reply.text.includes(benAsk.id));
      check("the list's number and its groups count only the others: a time two people asked for is now one person's", left.body?.title === "Requests for calls (2)" && left.body.groups.length === 2 && left.body.groups[0].requests.length === 1 && left.body.groups[0].many === null, `${left.body?.title} ${left.body?.groups.length}`);
      check("everyone else is shown as before", after.find((request) => request.id === annAsk.id)?.words === "About my garden." && after.find((request) => request.id === annAsk.id)?.name === ann.name);
      // One such request, asked for directly: "no longer available", with no name in any field.
      const GONE = "This request is no longer available.";
      const nameless = (reply: Reply, name: string) => {
        const page = reply.status === 200 ? (reply.json as AppBooking) : null;
        return page !== null && page.role === "host" && page.stageWords === GONE && page.title === "A request for a call" && page.host?.customerName === "" && page.host.known === false && page.host.rating === null && page.host.ratingWords === null && page.host.idConfirmed === false && page.host.words === null && page.host.photoId === null && page.host.note === null && page.host.answer === null && page.hearBy === null && page.refreshSeconds === null && !reply.text.includes(name);
      };
      const closedPage = await requestPage(cyAsk.id, hana.jar);
      const blockedPage = await requestPage(benAsk.id, hana.jar);
      check("the closed customer's request, opened directly, says it is no longer available, with no name in any field", nameless(closedPage.reply, cy.name), closedPage.reply.text.slice(0, 240));
      check("and so does the one across a block", nameless(blockedPage.reply, ben.name), blockedPage.reply.text.slice(0, 240));
      check('"Report" and "Block" are still there, under labels that name nobody', closedPage.body?.report === "Report this person" && closedPage.body.block?.label === "Block this person" && blockedPage.body?.report === "Report this person" && blockedPage.body.block?.label === "Block this person");
      await db.update(schema.user).set({ closedAt: null }).where(eq(schema.user.id, cy.id));
      await db.delete(schema.blocks).where(eq(schema.blocks.blockerId, ben.id));

      // A customer paused a moment ago, before the tidying-up (the pause is written straight into the database).
      await db.update(schema.user).set({ pausedAt: now }).where(eq(schema.user.id, cy.id));
      const during = await list(hana.jar);
      check("a customer paused a moment ago: his request is not in the host's list or its number", during.reply.status === 200 && during.body !== null && !everyRequest(during.body).some((request) => request.id === cyAsk.id) && during.body?.title === "Requests for calls (3)" && !during.reply.text.includes(cy.name), `${during.body?.title}`);
      const pausedPage = await requestPage(cyAsk.id, hana.jar);
      check("asked for directly it answers \"no longer available\", with no name in any field", nameless(pausedPage.reply, cy.name), pausedPage.reply.text.slice(0, 240));
      const webDuring = await asBrowser("/host/requests", { jar: hana.jar });
      check("the website's list leaves it out too", webDuring.status === 200 && !webDuring.text.includes(cy.name) && webDuring.text.includes(ann.name), `${webDuring.status}`);
      await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, cy.id));

      // A host paused a moment ago: her list holds no customer's details.
      await db.update(schema.user).set({ pausedAt: now }).where(eq(schema.user.id, hana.id));
      const hers = await list(hana.jar);
      check("a paused host's list holds no customer's details: it is empty, and says so", hers.reply.status === 200 && hers.body?.groups.length === 0 && hers.body.title === "Requests for calls (0)" && hers.body.empty === "Nothing is waiting for your answer." && ![ann, ben, cy, cust].some((one) => hers.reply.text.includes(one.name)), hers.reply.text.slice(0, 200));
      await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, hana.id));
      check("with the pauses lifted, everything is on the list again", (await list(hana.jar)).body?.title === "Requests for calls (4)");
    }

    // ----------------------------------------------------------------------
    console.log("\n2. One request as the host sees it");
    {
      // A host who has not passed the identity check (plans/82, part 2): the way to the check stands in Accept's
      // place, on her list and on the request's own screen. Her check is taken away for these lines and put back.
      await db.delete(schema.identityChecks).where(eq(schema.identityChecks.userId, hana.id));
      const noIdList = (await list(hana.jar)).body?.groups.flatMap((group) => group.requests.map((request) => request.answer)) ?? [];
      const noIdPage = (await requestPage(annAsk.id, hana.jar)).body?.host?.answer;
      const inPlace = (answer: (typeof noIdList)[number] | null | undefined) => answer?.accept === null && answer.propose === null && answer.decline === "Decline" && answer.idNeeded?.line === HOST_ID_WORDS.toAccept && answer.idNeeded.button === HOST_ID_WORDS.button;
      check("a host who has not passed the identity check is sent the line and the button in Accept's place, for every request on her list", noIdList.length > 0 && noIdList.every(inPlace), JSON.stringify(noIdList[0]).slice(0, 200));
      check("and on a request's own screen; declining is still offered", inPlace(noIdPage), JSON.stringify(noIdPage).slice(0, 200));
      await db.insert(schema.identityChecks).values({ userId: hana.id, stripeSessionId: `vs_host_${hana.id}`, status: "verified" as const, adult: true, verifiedName: "Check Host", checkedAt: new Date() });
      const backList = (await list(hana.jar)).body?.groups.flatMap((group) => group.requests.map((request) => request.answer)) ?? [];
      check("once she has passed, Accept is back and the line is gone", backList.length > 0 && backList.every((answer) => answer.accept === "Accept" && answer.idNeeded === null));
      const { reply, body } = await requestPage(annAsk.id, hana.jar);
      check("the host reads a request sent to her", reply.status === 200 && body?.role === "host" && body.title === `Request from ${ann.name}` && body.stage === "waiting" && body.stageWords === "Waiting for my answer.", reply.text.slice(0, 120));
      check("with when, the price, and by when she must answer", body?.startsAt === sameTime.toISOString() && body.minutes === 30 && body.price.words === "Free" && body.hearBy?.label === "Answer by" && body.hearBy.at === annAsk.respondBy?.toISOString());
      check("what she may know about the person asking", body?.host?.customerName === ann.name && body.host.known === true && body.host.ratingWords === "Rating: New" && body.host.idConfirmed === true && body.host.words?.label === "Their note" && body.host.words.text === "About my garden.");
      check("the host's part has exactly the parts the app knows", keys(body?.host) === "accounts,answer,customerName,idConfirmed,known,note,photoId,rating,ratingWords,words", keys(body?.host));
      const sure = body?.host?.answer?.sure ?? [];
      check("how she answers: Accept, with the question to ask first, and Decline", body?.host?.answer?.kind === "booked" && body.host.answer.accept === "Accept" && body.host.answer.decline === "Decline" && sure[0] === "Accept a 30-minute call on " && typeof sure[1] === "object" && "time" in sure[1] && sure[1].time === sameTime.toISOString() && sure[2] === ", for free?" && body.host.answer.yes === "Accept" && body.host.answer.no === "Not now" && body.host.answer.elsewhere === null, JSON.stringify(sure));
      check("her own notepad about them, empty so far", body?.host?.note?.title === `My notes with ${ann.name}` && body.host.note.text === null && body.host.note.max === NOTE_MAX && body.host.note.hint === "My private notes. Only I can see them.");
      check("she can block them, and is asked first", body?.block?.label === `Block ${ann.name}` && body.block.sure.startsWith(`${ann.name} can no longer ask you for calls or write to you. Your other calls with ${ann.name} that are still to come are cancelled at no charge`) && body.block.yes === "Block");
      check("nothing that is the customer's to do is on her page", body?.takeBack === null && body.takeBackSure === null && body.card === null && body.waitingWords === null && body.refreshSeconds === 20);
      check("no account id and no email address travels", !reply.text.includes(ann.id) && !reply.text.includes(hana.id) && !reply.text.includes("@example.test"));
      // The customer of the same kind of request sees nothing of the host's part.
      const mine = await requestPage(custAsk.id, cust.jar);
      check("the customer's page of a request has no host's part, and nothing about ratings or notes", mine.body?.role === "customer" && mine.body.host === null && !mine.reply.text.includes("ratingWords") && mine.body.block === null && mine.body.report === null && mine.body.takeBack !== null);
      check("another host, and a stranger, do not find it", refusal((await requestPage(annAsk.id, other.jar)).reply) === "not_found" && refusal((await requestPage(annAsk.id, cust.jar)).reply) === "not_found" && refusal((await requestPage(annAsk.id)).reply) === "not_signed_in");
      // What does not exist for the host: a request still at its card step, and a member's booking that never became a call.
      const base = { hostId: hana.id, customerId: dee.id, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 2000, totalCents: 4000, freeCancelMinutes: 0, note: "" };
      const slot = next();
      const [draft] = await db.insert(schema.bookings).values({ ...base, startsAt: slot, endsAt: new Date(slot.getTime() + 30 * MINUTE), stage: "card", source: "customer", requestKey: randomUUID() }).returning();
      const [unmade] = await db.insert(schema.bookings).values({ ...base, startsAt: slot, endsAt: new Date(slot.getTime() + 30 * MINUTE), stage: "paying", source: "member", requestKey: randomUUID() }).returning();
      const gone = await requestPage(draft.id, hana.jar);
      check("a request still at its card step does not exist for the host, in the same words as somebody else's", refusal(gone.reply) === "not_found" && gone.reply.text === (await requestPage(annAsk.id, other.jar)).reply.text);
      check("nor does a member's booking that never became a call", refusal((await requestPage(unmade.id, hana.jar)).reply) === "not_found");
      check("and none of her steps reach them", refusal(await step(draft.id, "accept", hana.jar)) === "not_found" && refusal(await step(draft.id, "decline", hana.jar)) === "not_found" && refusal(await step(unmade.id, "accept", hana.jar)) === "not_found" && refusal(await step(draft.id, "block", hana.jar)) === "not_found" && refusal(await step(draft.id, "note", hana.jar, { text: "x", shown: null })) === "not_found" && (await row(draft.id)).stage === "card");
      check("they are not on her list either", await notOnList(hana.jar, draft.id, unmade.id));
    }

    // ----------------------------------------------------------------------
    console.log("\n3. Accepting");
    {
      check("nobody signed in, a browser, another host and the customer cannot accept", refusal(await step(annAsk.id, "accept")) === "not_signed_in" && refusal(await asBrowser(`/api/app/bookings/${annAsk.id}/accept`, { jar: hana.jar, body: {} })) === "not_the_app" && refusal(await step(annAsk.id, "accept", other.jar)) === "not_found" && refusal(await step(custAsk.id, "accept", cust.jar)) === "not_found" && refusal(await step(custAsk.id, "decline", cust.jar)) === "not_found" && (await row(annAsk.id)).stage === "waiting" && (await row(custAsk.id)).stage === "waiting");
      await db.update(schema.user).set({ pausedAt: now }).where(eq(schema.user.id, hana.id));
      check("a paused host cannot accept, and is told she is paused", refusal(await step(annAsk.id, "accept", hana.jar)) === "paused" && (await row(annAsk.id)).stage === "waiting");
      await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, hana.id));

      const done = await step(annAsk.id, "accept", hana.jar);
      const page = done.json as AppBooking;
      const accepted = await row(annAsk.id);
      // The page itself says "You accepted. The call is booked."; the notice beside it adds only what that does not say
      // (plans/61: the two together said "accepted" twice).
      // No notice beside it: nobody else is told anything at her yes (plans/135-a-clashing-request-stays.md).
      check("the host accepts: the call is booked, and the answer is the request's page as it stands, with no notice about anyone else", done.status === 200 && page.stage === "accepted" && page.stageWords === "You accepted. The call is booked." && page.notice === null && page.host?.answer === null && page.call?.id === accepted.callId && page.hearBy === null, done.text.slice(0, 160));
      const [call] = await db.select().from(schema.calls).where(eq(schema.calls.id, accepted.callId!));
      const passed = await row(benAsk.id);
      check("the call is made, both are taken for it, and the other person's request for that time stays (plans/135)", call?.hostId === hana.id && call.customerId === ann.id && call.startsAt.getTime() === sameTime.getTime() && call.billing === "host" && (await busyOf(hana.id)).some((b) => b.bookingId === annAsk.id) && (await busyOf(ann.id)).some((b) => b.bookingId === annAsk.id) && passed.stage === "waiting" && (await busyOf(ben.id)).length === 1);
      check("with the customer's email, none to the host who has just pressed it (plans/140), and none to the other person about it", (await emailsTo(ann.email, "accepted your request")) === 1 && (await emailsTo(hana.email, `You accepted a call with ${ann.name}`)) === 0 && (await emailsTo(ben.email, "another request")) === 0 && (await emailsTo(ben.email, "no longer")) === 0);
      // Calls in your own calendar (plans/145, part 1): her one email after "Accept" is the short one that carries the call's calendar file.
      check("the host gets the one short email that puts the call into her calendar, and the customer's email carries his own entry", (await emailsTo(hana.email, `Call with ${ann.name}, `)) === 1 && (await db.select().from(schema.emailOutbox).where(inArray(schema.emailOutbox.dedupeKey, [`accepted:${annAsk.id}:customer`, `accepted:${annAsk.id}:host`]))).filter((row) => row.calendarFile?.includes(`UID:call-${accepted.callId}-`) && row.calendarFile.includes(`mailto:${row.to}`)).length === 2);
      // The very same through the website's own function, for another host with the same two requests.
      const twin = await asHost(await person("twin"), "twin", `Twin Host ${RUN}`);
      const twinTime = (await timesOf(twin.id))[6];
      const first = await ask(dee, twin.id, twinTime, "About my garden.");
      const second = await ask(eve, twin.id, twinTime);
      const { callId } = await B.accept({ bookingId: first.id, hostId: twin.id, now: new Date() });
      const [twinCall] = await db.select().from(schema.calls).where(eq(schema.calls.id, callId));
      const length = (list2: Awaited<ReturnType<typeof busyOf>>, bookingId: string) => {
        const entry = list2.find((b) => b.bookingId === bookingId)!;
        return entry.endsAt.getTime() - entry.startsAt.getTime();
      };
      check(
        "it is the same call, the same busy time and the same request left waiting as the website's own function makes",
        twinCall.billing === call.billing && twinCall.pricePer15Cents === call.pricePer15Cents && twinCall.endsAt.getTime() - twinCall.startsAt.getTime() === call.endsAt.getTime() - call.startsAt.getTime() && length(await busyOf(twin.id), first.id) === length(await busyOf(hana.id), annAsk.id) && length(await busyOf(dee.id), first.id) === length(await busyOf(ann.id), annAsk.id) && (await row(second.id)).stage === passed.stage && (await row(second.id)).endedReason === passed.endedReason && (await row(first.id)).payBy === accepted.payBy,
      );
      check("and the same emails", (await emailsTo(dee.email, "accepted your request")) === 1 && (await emailsTo(eve.email, twin.displayName)) === (await emailsTo(ben.email, hana.displayName)));

      const twice = await step(annAsk.id, "accept", hana.jar);
      check("answered a second time, it is no longer waiting, whichever answer comes second", sentence(twice) === "This request is no longer waiting for an answer." && sentence(await step(annAsk.id, "decline", hana.jar)) === "This request is no longer waiting for an answer." && (await row(annAsk.id)).stage === "accepted");
      // The other request for that time (plans/135-a-clashing-request-stays.md): it stays, without Accept.
      const bensForHer = (await requestPage(benAsk.id, hana.jar)).body?.host?.answer;
      const inList = (await list(hana.jar)).body?.groups.flatMap((group) => group.requests).find((one) => one.id === benAsk.id)?.answer;
      check(
        "the other request stays on her list and its own screen: no Accept, 'You are no longer free at this time.', and still 'Decline' and 'Propose another time'",
        bensForHer?.accept === null && bensForHer.taken === "You are no longer free at this time." && bensForHer.decline === "Decline" && bensForHer.propose !== null && inList?.accept === null && inList.taken === bensForHer.taken && inList.propose !== null && (await requestPage(annAsk.id, hana.jar)).body?.stage === "accepted",
        JSON.stringify(bensForHer)?.slice(0, 200),
      );
      check("a press on Accept that still arrives is refused in a sentence, and it stays waiting", /cannot be accepted/.test(sentence(await step(benAsk.id, "accept", hana.jar))) && (await row(benAsk.id)).stage === "waiting", sentence(await step(benAsk.id, "accept", hana.jar)));
      // What its customer reads, in the sentence his screen is given (he is not signed in to the app in this script).
      const { stageWords } = await import("../src/lib/booking/request-words");
      check("its customer still reads that it waits", stageWords(await row(benAsk.id), "customer") === "Sent. Waiting for the host's answer.");
      const bensEnd = (await step(benAsk.id, "decline", hana.jar)).json as AppBooking;
      const bensOwn = { stageWords: stageWords(await row(benAsk.id), "customer") };
      check(
        "she declines it: she reads that she declined, he reads only that she is no longer available at that time, on his screen and in his email",
        bensEnd.stageWords === "You declined this request." && bensOwn.stageWords === "The host is no longer available at that time." && (await emailsTo(ben.email, "is no longer available at that time")) === 1 && (await emailsTo(ben.email, "could not take your request")) === 0 && (await emailsTo(ben.email, "another request")) === 0 && (await busyOf(ben.id)).length === 0,
        `${bensEnd.stageWords} / ${bensOwn.stageWords}`,
      );

      // After the time to answer.
      await db.update(schema.bookings).set({ respondBy: new Date(Date.now() - MINUTE) }).where(eq(schema.bookings.id, cyAsk.id));
      check("after the time to answer has passed", sentence(await step(cyAsk.id, "accept", hana.jar)) === "The time to answer this request has passed." && (await row(cyAsk.id)).stage === "waiting");
      // The same when the time to answer runs out while the answer is waiting its turn: the clock is read after
      // the wait, not when the answer was sent. Her calendar is held here, the answer is sent three seconds before
      // the deadline, and the calendar is let go a second after it.
      const { lockCalendars } = await import("../src/lib/booking/bookings");
      await db.update(schema.bookings).set({ respondBy: new Date(Date.now() + 3_000) }).where(eq(schema.bookings.id, cyAsk.id));
      let calendarHeld = () => {};
      let letCalendarGo = () => {};
      const isHeld = new Promise<void>((done) => (calendarHeld = done));
      const untilLetGo = new Promise<void>((done) => (letCalendarGo = done));
      const holding = db.transaction(async (tx) => {
        await lockCalendars(tx, [hana.id]);
        calendarHeld();
        await untilLetGo;
      });
      await isHeld;
      const sentInTime = Date.now() < (await row(cyAsk.id)).respondBy!.getTime();
      const waitedAnswer = step(cyAsk.id, "accept", hana.jar);
      await new Promise((done) => setTimeout(done, 4_000));
      letCalendarGo();
      await holding;
      const waited = await waitedAnswer;
      const afterWait = await row(cyAsk.id);
      check("an answer sent in time that waited its turn past the deadline is refused, and no call is made", sentInTime && sentence(waited) === "The time to answer this request has passed." && afterWait.stage === "waiting" && afterWait.callId === null, `${sentInTime} ${waited.status} ${afterWait.stage}`);
      await db.update(schema.bookings).set({ respondBy: cyAsk.respondBy }).where(eq(schema.bookings.id, cyAsk.id));
      // The time taken meanwhile: the host asked somebody else for a call of her own at that very time.
      await db.insert(schema.identityChecks).values({ userId: hana.id, stripeSessionId: `vs_check_${RUN}_hana`, status: "verified", adult: true, checkedAt: now });
      const own = await ask({ id: hana.id, name: hana.name, email: hana.email }, other.id, cyAsk.startsAt);
      check("with the time taken meanwhile by a request of her own", sentence(await step(cyAsk.id, "accept", hana.jar)) === "You already have a call or a request of your own at that time, so this one cannot be accepted." && (await row(cyAsk.id)).stage === "waiting");
      await B.takeBack({ bookingId: own.id, customerId: hana.id, now: new Date() });
      // A paid request, and no payout account.
      const paidSlot = next();
      const [paid] = await db.insert(schema.bookings).values({ hostId: hana.id, customerId: dee.id, startsAt: paidSlot, endsAt: new Date(paidSlot.getTime() + 30 * MINUTE), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 2000, totalCents: 4000, freeCancelMinutes: 0, note: "", stage: "waiting", source: "customer", requestKey: randomUUID(), requestedAt: now, respondBy: new Date(Date.now() + 60 * MINUTE) }).returning();
      const paidPage = (await requestPage(paid.id, hana.jar)).body;
      check("a paid request asks 'for $40.00?' before it is accepted", paidPage?.host?.answer?.sure[2] === " for $40.00?" && paidPage.price.words === "$40.00");
      check("without a payout account a paid request cannot be accepted, in the website's own sentence", sentence(await step(paid.id, "accept", hana.jar)) === "Your payout account is not ready, so you cannot accept paid requests yet. Finish the payout setup first." && (await row(paid.id)).stage === "waiting");
      // A call asked for right now is answered where such calls arrive.
      const [instant] = await db.insert(schema.bookings).values({ hostId: hana.id, customerId: eve.id, startsAt: new Date(Date.now() + 3 * MINUTE), endsAt: new Date(Date.now() + 33 * MINUTE), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, note: "", stage: "waiting", source: "now", requestKey: randomUUID(), requestedAt: now, respondBy: new Date(Date.now() + 2 * MINUTE) }).returning();
      const onList = everyRequest((await list(hana.jar)).body).find((request) => request.id === instant.id);
      const instantPage = (await requestPage(instant.id, hana.jar)).body;
      check("a call asked for right now is on the list as that kind, and its page says where it is answered", onList?.kind === "now" && onList.answer.elsewhere === 'A request for a call right now is answered in the box that pops up while "Available now" is on.' && instantPage?.host?.answer?.kind === "now" && instantPage.host.answer.elsewhere === 'A request for a call right now is answered in the box that pops up while "Available now" is on.');
      // The account its customer connected (plans/132): said in words, with no address to open. Leaving the app for
      // it would switch "Available now" off. A booked request of the same person carries the address.
      await db.insert(schema.socialAccounts).values({ userId: eve.id, network: "instagram", nameTyped: `eve.${RUN}`, nameKey: `eve.${RUN}`, url: `https://example.test/instagram/eve.${RUN}`, code: `connect-${RUN}`, codeExpiresAt: new Date(Date.now() + 24 * 60 * MINUTE), confirmedAt: now, providerAccountId: `number-${RUN}` });
      const [bookedToo] = await db.insert(schema.bookings).values({ hostId: hana.id, customerId: eve.id, startsAt: new Date(Date.now() + 5 * 24 * 60 * MINUTE), endsAt: new Date(Date.now() + (5 * 24 * 60 + 30) * MINUTE), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 0, totalCents: 0, freeCancelMinutes: 0, note: "", stage: "waiting", source: "customer", requestKey: randomUUID(), requestedAt: now, respondBy: new Date(Date.now() + 24 * 60 * MINUTE) }).returning();
      const withAccounts = everyRequest((await list(hana.jar)).body);
      const words = JSON.stringify([{ label: "Instagram", name: `eve.${RUN}`, url: null }]);
      const linked = JSON.stringify([{ label: "Instagram", name: `eve.${RUN}`, url: `https://example.test/instagram/eve.${RUN}` }]);
      const pageAccounts = async (id: string) => JSON.stringify((await requestPage(id, hana.jar)).body?.host?.accounts);
      const listed = (id: string) => JSON.stringify(withAccounts.find((request) => request.id === id)?.accounts);
      check("a request to call right now names the customer's connected account without an address, on the list and on its page; a booked request carries the address; never the network's number", listed(instant.id) === words && (await pageAccounts(instant.id)) === words && listed(bookedToo.id) === linked && (await pageAccounts(bookedToo.id)) === linked && !JSON.stringify(withAccounts).includes(`number-${RUN}`), `${listed(instant.id)} ${listed(bookedToo.id)}`);
      await db.delete(schema.bookings).where(eq(schema.bookings.id, bookedToo.id));
      await db.delete(schema.socialAccounts).where(eq(schema.socialAccounts.userId, eve.id));
      // A host whose own account is paused is offered nothing for it: "Available now" is not hers to use while
      // paused, and its list no longer has the request. (For a booked request she is still offered declining.)
      await db.update(schema.user).set({ pausedAt: now }).where(eq(schema.user.id, hana.id));
      const pausedInstant = (await requestPage(instant.id, hana.jar)).body;
      await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, hana.id));
      check("a paused host is not sent to her Available now page for it: its page offers her no answer at all", pausedInstant !== null && pausedInstant.role === "host" && pausedInstant.host?.customerName === eve.name && pausedInstant.host.answer === null && !JSON.stringify(pausedInstant).includes("Available now"), JSON.stringify(pausedInstant?.host).slice(0, 200));
            check("and neither answer is taken for it here", sentence(await step(instant.id, "accept", hana.jar)) === 'A request for a call right now is answered in the box that pops up while "Available now" is on.' && sentence(await step(instant.id, "decline", hana.jar)) === sentence(await step(instant.id, "accept", hana.jar)) && (await row(instant.id)).stage === "waiting");
      await db.delete(schema.bookings).where(inArray(schema.bookings.id, [paid.id, instant.id]));
    }

    // ----------------------------------------------------------------------
    console.log("\n4. Declining");
    {
      await db.update(schema.user).set({ pausedAt: now }).where(eq(schema.user.id, hana.id));
      const done = await step(cyAsk.id, "decline", hana.jar);
      await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, hana.id));
      const page = done.json as AppBooking;
      check("the host declines (a paused host too), and the answer is the page as it stands", done.status === 200 && page.stage === "declined" && page.stageWords === "You declined this request." && page.notice === "Declined. The customer has been told." && page.host?.answer === null, done.text.slice(0, 160));
      check("the customer is free again and told", (await row(cyAsk.id)).stage === "declined" && !(await busyOf(cy.id)).some((b) => b.bookingId === cyAsk.id) && (await emailsTo(cy.email, "could not take your request")) === 1);
      check("declined a second time, it is no longer waiting", sentence(await step(cyAsk.id, "decline", hana.jar)) === "This request is no longer waiting for an answer.");
      // A decline is a no to that time, not to the person (plans/101-booking-on-short-notice.md, rule 10): no wait.
      let refusedAgain = "";
      const again = await ask(cy, hana.id, next()).catch((error: Error) => ((refusedAgain = error.message), null));
      check("that customer can ask her again at once, as on the website", again?.stage === "waiting" && refusedAgain === "", refusedAgain);
      // (Taken back, so that the checks below find her list as before.)
      if (again) await B.takeBack({ bookingId: again.id, customerId: cy.id, now: new Date() });
      check("the list no longer has it", await notOnList(hana.jar, cyAsk.id));
    }

    // ----------------------------------------------------------------------
    console.log("\n5. The host's private note");
    {
      const save = (id: string, jar: Jar | undefined, body: unknown) => step(id, "note", jar, body);
      check("nobody signed in, a browser, another host and the customer cannot write it", refusal(await save(custAsk.id, undefined, { text: "x", shown: null })) === "not_signed_in" && refusal(await asBrowser(`/api/app/bookings/${custAsk.id}/note`, { jar: hana.jar, body: { text: "x", shown: null } })) === "not_the_app" && refusal(await save(custAsk.id, other.jar, { text: "x", shown: null })) === "not_found" && refusal(await save(custAsk.id, cust.jar, { text: "x", shown: null })) === "not_found");
      check("what is sent must be a note and what the screen was showing", refusal(await save(custAsk.id, hana.jar, { text: 5, shown: null })) === "not_valid" && refusal(await save(custAsk.id, hana.jar, { text: "x" })) === "not_valid" && refusal(await save(custAsk.id, hana.jar, {})) === "not_valid");
      const saved = await save(custAsk.id, hana.jar, { text: "Likes mornings.", shown: null });
      check("she saves a note, and is told so", saved.status === 200 && keys(saved.json) === "text,words" && (saved.json as AppNoteSaved).text === "Likes mornings." && (saved.json as AppNoteSaved).words === "Saved.");
      check("it is on the request's page and on the list from then on", (await requestPage(custAsk.id, hana.jar)).body?.host?.note?.text === "Likes mornings." && everyRequest((await list(hana.jar)).body).find((request) => request.id === custAsk.id)?.note === "Likes mornings.");
      check("the customer never sees it", !(await requestPage(custAsk.id, cust.jar)).reply.text.includes("mornings"));
      const stale = await save(custAsk.id, hana.jar, { text: "Likes evenings.", shown: null });
      check("a save from a screen that is out of date is refused, and nothing is lost", refusal(stale) === "not_valid" && sentence(stale).endsWith("Nothing was saved. What you typed is still in the box.") && (await requestPage(custAsk.id, hana.jar)).body?.host?.note?.text === "Likes mornings.", sentence(stale));
      const long = await save(custAsk.id, hana.jar, { text: "x".repeat(NOTE_MAX + 1), shown: "Likes mornings." });
      check("a note that is too long is refused in the website's sentence", sentence(long).startsWith("A note can be up to ") && sentence(long).endsWith("Nothing was saved. What you typed is still in the box."));
      const changed = await save(custAsk.id, hana.jar, { text: "Likes evenings.", shown: "Likes mornings." });
      const emptied = await save(custAsk.id, hana.jar, { text: "", shown: "Likes evenings." });
      check("she changes it, and an empty note removes it", (changed.json as AppNoteSaved).text === "Likes evenings." && emptied.status === 200 && (emptied.json as AppNoteSaved).text === null && (await db.select().from(schema.hostNotes).where(eq(schema.hostNotes.hostId, hana.id))).length === 0);
      // Across a block no note can be kept, and none is shown. (The refusal is now the request's own: while its
      // details are withheld, the address neither sends the note nor takes a change to it. Part 09a, decision 6.)
      await db.insert(schema.blocks).values({ blockerId: cust.id, blockedId: hana.id });
      const across = await save(custAsk.id, hana.jar, { text: "After the block.", shown: null });
      check("across a block she can keep no note", sentence(across) === "This request is no longer available. Nothing was saved. What you typed is still in the box." && (await requestPage(custAsk.id, hana.jar)).body?.host?.note === null && (await db.select().from(schema.hostNotes).where(eq(schema.hostNotes.hostId, hana.id))).length === 0, sentence(across));
      await db.delete(schema.blocks).where(eq(schema.blocks.blockerId, cust.id));
      // The same while the customer is paused (which the note's own rule would have let through).
      await db.update(schema.user).set({ pausedAt: now }).where(eq(schema.user.id, cust.id));
      const whilePaused = await save(custAsk.id, hana.jar, { text: "During the pause.", shown: null });
      check("nor while the customer's account is paused: the note on a request follows the request", refusal(whilePaused) === "not_valid" && sentence(whilePaused) === "This request is no longer available. Nothing was saved. What you typed is still in the box." && (await requestPage(custAsk.id, hana.jar)).body?.host?.note === null && (await db.select().from(schema.hostNotes).where(eq(schema.hostNotes.hostId, hana.id))).length === 0, sentence(whilePaused));
      await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, cust.id));
      check("with the pause lifted her notepad is back", (await requestPage(custAsk.id, hana.jar)).body?.host?.note?.text === null);
    }

    // ----------------------------------------------------------------------
    console.log("\n6. Blocking");
    {
      check("nobody signed in, a browser and another host cannot block through a request", refusal(await step(custAsk.id, "block")) === "not_signed_in" && refusal(await asBrowser(`/api/app/bookings/${custAsk.id}/block`, { jar: hana.jar, body: {} })) === "not_the_app" && refusal(await step(custAsk.id, "block", other.jar)) === "not_found" && (await db.select().from(schema.blocks).where(eq(schema.blocks.blockedId, cust.id))).length === 0);
      const done = await step(custAsk.id, "block", hana.jar);
      const page = done.json as AppBooking;
      const blocks = await db.select().from(schema.blocks).where(and(eq(schema.blocks.blockerId, hana.id), eq(schema.blocks.blockedId, cust.id)));
      check("the host blocks the person asking: it is done, and their request has ended", done.status === 200 && blocks.length === 1 && page.notice === "Blocked. You will have no more calls with each other, and any requests or future calls between you have ended." && page.stage !== "waiting" && page.host?.answer === null && (await row(custAsk.id)).stage !== "waiting", done.text.slice(0, 200));
      // (Until part 09a her page kept the customer's name and said "This request has ended."; both are turned round.)
      check("from then on her page of it says nothing about them, not even the name", page.host?.known === false && page.host.words === null && page.host.note === null && page.host.customerName === "" && page.title === "A request for a call" && !done.text.includes(cust.name), done.text.slice(0, 200));
      check("it says that the request is no longer available (not that it was not answered in time), and does not offer to block again", page.stageWords === "This request is no longer available." && page.block === null && page.report === "Report this person", `${page.stageWords} ${JSON.stringify(page.block)}`);
      const web = await asBrowser(`/bookings/${custAsk.id}`, { jar: hana.jar });
      // (On purpose not the app's sentence: the website's page keeps its own, "This request has ended."; the app says "This request is no longer available.")
      // (Since plans/143 the website's page of a request leads a host on to her list of requests, with the sentence.)
      const onward = new URL(String(web.headers.location ?? ""), BASE);
      check("the website's page keeps its own sentence, \"This request has ended.\" (not that it was not answered in time)", web.status === 307 && onward.pathname === "/host/requests" && onward.searchParams.get("notice") === "This request has ended.", `${web.status} ${web.headers.location}`);
      check("and it is off her list", await notOnList(hana.jar, custAsk.id));
      const again = await step(custAsk.id, "block", hana.jar);
      check("blocking again changes nothing and is answered the same way", again.status === 200 && (await db.select().from(schema.blocks).where(and(eq(schema.blocks.blockerId, hana.id), eq(schema.blocks.blockedId, cust.id)))).length === 1);
      // The customer of a request can block its host the same way.
      const custAsk2 = await ask({ id: cust.id, name: cust.name, email: cust.email }, other.id, (await timesOf(other.id))[9]);
      const byCustomer = await step(custAsk2.id, "block", cust.jar);
      check("the customer of a request can block its host the same way", byCustomer.status === 200 && (byCustomer.json as AppBooking).role === "customer" && (byCustomer.json as AppBooking).notice?.startsWith("Blocked.") === true && (await db.select().from(schema.blocks).where(and(eq(schema.blocks.blockerId, cust.id), eq(schema.blocks.blockedId, other.id)))).length === 1 && (await row(custAsk2.id)).stage !== "waiting");
      check("a step that does not exist is not found", refusal(await step(custAsk.id, "report", hana.jar)) === "not_found");
      // A request that stopped at its card step never reached the host, also after it has ended: nobody blocks anybody through it.
      const stopSlot = (await timesOf(other.id))[12];
      const [stopped] = await db.insert(schema.bookings).values({ hostId: other.id, customerId: hana.id, startsAt: stopSlot, endsAt: new Date(stopSlot.getTime() + 30 * MINUTE), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 2000, totalCents: 4000, freeCancelMinutes: 0, note: "", stage: "ran_out", source: "customer", requestKey: randomUUID(), endedReason: "the card was not entered in time", endedAt: now }).returning();
      const stoppedPage = await requestPage(stopped.id, hana.jar);
      check("a request that ended at its card step offers no Block and no Report, and no block can be made through it", stoppedPage.reply.status === 200 && stoppedPage.body?.block === null && stoppedPage.body.report === null && refusal(await step(stopped.id, "block", hana.jar)) === "not_found" && (await db.select().from(schema.blocks).where(and(eq(schema.blocks.blockerId, hana.id), eq(schema.blocks.blockedId, other.id)))).length === 0);
    }
  } finally {
    const ids = made.length ? made : ["-"];
    const mine = await db.select({ id: schema.bookings.id, callId: schema.bookings.callId }).from(schema.bookings).where(or(inArray(schema.bookings.customerId, ids), inArray(schema.bookings.hostId, ids)));
    const bookingIds = mine.length ? mine.map((b) => b.id) : [randomUUID()];
    // The calls of this run's people, also one whose booking was never written (a check that stopped half-way).
    const callsOfMine = await db.select({ id: schema.calls.id }).from(schema.calls).where(or(inArray(schema.calls.customerId, ids), inArray(schema.calls.hostId, ids)));
    const callIds = [...new Set([...mine.flatMap((b) => (b.callId ? [b.callId] : [])), ...callsOfMine.map((c) => c.id)])];
    await db.delete(schema.busyEntries).where(inArray(schema.busyEntries.bookingId, bookingIds));
    await db.delete(schema.bookings).where(inArray(schema.bookings.id, bookingIds));
    // (What the video service said about a call of this run, should a check have stopped before taking it away.)
    if (callIds.length) await db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, callIds));
    if (callIds.length) await db.delete(schema.calls).where(inArray(schema.calls.id, callIds));
    await db.delete(schema.hostNotes).where(or(inArray(schema.hostNotes.hostId, ids), inArray(schema.hostNotes.customerId, ids)));
    await db.delete(schema.socialAccounts).where(inArray(schema.socialAccounts.userId, ids));
    await db.delete(schema.identityChecks).where(inArray(schema.identityChecks.userId, ids));
    await db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, ids), inArray(schema.blocks.blockedId, ids)));
    await db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, ids));
    await db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids));
    await db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids));
    await db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids));
    await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `appreq-${RUN}-%`));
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
