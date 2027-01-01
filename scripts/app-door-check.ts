/**
 * Testing tool: talks to the app running on this computer the way the phone app will, and checks
 * the door for it (plans/45-phone-apps/01-the-door.md): what comes in the app's way and what does
 * not, signing in from an app, where emailed links may lead, the opening address, the switches
 * for the apps, and that the login is only extended by the phone's own request to the login tool.
 *
 * It empties the table of attempt limits and rewrites the founder's switches as it goes, so it
 * only runs against a database made for checking (its name must end in "_check"), never the one
 * other work shares. It removes the accounts it made and puts the switches back as they were.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/app-door-check.ts [--app=http://localhost:3000]
 * (the app must be running against the same database)
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import http from "node:http";
import { and, asc, desc, eq, inArray, like, sql } from "drizzle-orm";
import { APP_ORIGIN } from "../src/lib/auth-rules";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import type { AppSignUpStep, AppStart, AppWelcome, AppWelcomeDone, Refusal } from "../src/lib/app-door/types";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";
import { APP_NAME } from "../src/lib/home/app-name";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length) ?? "http://localhost:3000";
const RUN = randomUUID().slice(0, 8);
const DAY = 24 * 3_600_000;

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

/** What a phone keeps of a login: each cookie's value, and until when the server said to keep it. */
type Jar = Map<string, { value: string; until: number | null }>;
type Reply = { status: number; json: Record<string, unknown> | null; text: string; location: string | null; headers: http.IncomingHttpHeaders; setCookies: string[] };

function keepCookies(jar: Jar | undefined, setCookies: string[]) {
  for (const cookie of setCookies) {
    const [pair, ...attributes] = cookie.split(";");
    const at = pair.indexOf("=");
    const name = pair.slice(0, at).trim();
    const value = pair.slice(at + 1);
    const maxAge = attributes.map((a) => /^\s*max-age=(-?\d+)\s*$/i.exec(a)?.[1]).find((found) => found !== undefined);
    if (!value || maxAge === "0") jar?.delete(name);
    else jar?.set(name, { value, until: maxAge === undefined ? null : Date.now() + Number(maxAge) * 1000 });
  }
}
const asCookie = (jar: Jar) => [...jar].map(([name, kept]) => `${name}=${kept.value}`).join("; ");

/**
 * One request sent exactly as given, with nothing added. (The usual `fetch` of this tool adds a
 * browser-like mark of its own to every request, which a phone app does not send, and which the
 * door rightly refuses. So requests are sent with the plain sender underneath.)
 */
function plain(path: string, options: { method?: string; body?: unknown; headers?: Record<string, string>; jar?: Jar } = {}): Promise<Reply> {
  const url = new URL(path.startsWith("http") ? path : `${BASE}${path}`);
  // Only ever the app under test: a link from an email that led anywhere else would carry its key there.
  if (url.origin !== new URL(BASE).origin) return Promise.reject(new Error(`This tool only talks to ${BASE}; it will not open ${url.origin}.`));
  const payload = options.body !== undefined ? JSON.stringify(options.body) : undefined;
  const headers: Record<string, string> = { ...options.headers };
  if (payload !== undefined) {
    headers["content-type"] = "application/json";
    headers["content-length"] = String(Buffer.byteLength(payload));
  }
  return new Promise((resolve, reject) => {
    const request = http.request(url, { method: options.method ?? (payload !== undefined ? "POST" : "GET"), headers }, (response) => {
      const chunks: Buffer[] = [];
      response.on("data", (chunk: Buffer) => chunks.push(chunk));
      // An answer that breaks off half way is a failure, not a wait without end.
      response.on("error", reject);
      response.on("end", () => {
        const text = Buffer.concat(chunks).toString("utf8");
        const setCookies = response.headers["set-cookie"] ?? [];
        keepCookies(options.jar, setCookies);
        let json: Record<string, unknown> | null = null;
        try {
          json = JSON.parse(text);
        } catch {
          // not JSON
        }
        resolve({ status: response.statusCode ?? 0, json, text, location: response.headers.location ?? null, headers: response.headers, setCookies });
      });
    });
    request.on("error", reject);
    // No answer in half a minute: the request is given up, so whatever this tool changed can still be put back.
    request.setTimeout(30_000, () => request.destroy(new Error(`No answer within 30 seconds from ${url.pathname}.`)));
    if (payload !== undefined) request.write(payload);
    request.end();
  });
}

type Sent = { method?: string; body?: unknown; jar?: Jar; headers?: Record<string, string> };
/**
 * A request the way the phone app sends it. To the login tool: its name, where it says it comes
 * from, and its kept login as a cookie (what the login tool's kit for phones does). To an address
 * of the door: its name, and its kept login in the app's own header, with no cookie at all.
 */
function asApp(path: string, options: Sent = {}): Promise<Reply> {
  const kept = options.jar?.size ? asCookie(options.jar) : null;
  const headers: Record<string, string> = { [APP_HEADER]: "android 1.0.0" };
  if (path.startsWith("/api/app/")) {
    if (kept) headers[SIGN_IN_HEADER] = kept;
  } else {
    headers["expo-origin"] = APP_ORIGIN;
    if (kept) headers.cookie = kept;
  }
  return plain(path, { ...options, headers: { ...headers, ...options.headers } });
}
/** A request the way a browser on our own site sends it. */
function asBrowser(path: string, options: Sent = {}): Promise<Reply> {
  const headers: Record<string, string> = { origin: BASE, "sec-fetch-site": "same-origin", "sec-fetch-mode": "cors", "sec-fetch-dest": "empty" };
  if (options.jar?.size) headers.cookie = asCookie(options.jar);
  return plain(path, { ...options, headers: { ...headers, ...options.headers } });
}

const strongPassword = () => randomBytes(12).toString("base64url");
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const refusal = (reply: Reply) => (reply.json as Refusal | null)?.error?.code ?? `no code, status ${reply.status}`;

async function main() {
  requireLocalDatabase();
  const setting = new URL(process.env.DATABASE_URL ?? "");
  // The address can also name its database or its computer after a "?", which would win over what is checked here.
  for (const override of ["database", "dbname", "host", "hostaddr", "port", "service"]) {
    if (setting.searchParams.has(override)) throw new Error(`DATABASE_URL must name its database in the address itself, not with "?${override}=".`);
  }
  const { db, schema } = await import("../src/db");
  const { switches, setSwitches } = await import("../src/lib/safety/switches");
  const closing = await import("../src/lib/profiles/closing");
  // Asked of the connection itself, before anything is written: which database is this really?
  const [{ name: database }] = (await db.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
  if (!database.endsWith("_check")) {
    throw new Error(`This script empties the attempt limits and rewrites the switches, so it only runs against a database made for checking (a name ending in "_check"), not "${database}".`);
  }

  const up = await asBrowser("/login").catch(() => null);
  if (!up || up.status !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);

  const address = (name: string) => `check-${RUN}-${name}@example.test`;
  const userByEmail = async (email: string) => (await db.select().from(schema.user).where(eq(schema.user.email, email)))[0];
  const freshLimits = () => db.delete(schema.rateLimit);
  const start = async (jar?: Jar, headers?: Record<string, string>) => {
    const reply = await asApp("/api/app/start", { jar, headers });
    return { reply, body: reply.json as AppStart | null };
  };

  /** The emails to an address whose subject contains some words, the oldest first. Emails are sent in the background, so wait a little. */
  async function emails(to: string, subject: string, atLeast = 1): Promise<{ body: string; link: string }[]> {
    for (let i = 0; i < 25; i++) {
      const found = await db
        .select()
        .from(schema.emailOutbox)
        .where(and(eq(schema.emailOutbox.to, to), like(schema.emailOutbox.subject, `%${subject}%`)))
        .orderBy(asc(schema.emailOutbox.createdAt));
      if (found.length >= atLeast) return found.map((mail) => ({ body: mail.body, link: mail.body.match(/https?:\/\/\S+/)?.[0] ?? "" }));
      await pause(200);
    }
    return [];
  }

  /** Signs up the app's way, confirms the email in a browser, finishes "18 and terms", and signs in the app's way. */
  async function newPerson(name: string) {
    const person = { name: `Check ${name}`, email: address(name), password: strongPassword(), jar: new Map() as Jar };
    await asApp("/api/auth/sign-up/email", { body: { name: person.name, email: person.email, password: person.password, callbackURL: `${BASE}/welcome` } });
    const [mail] = await emails(person.email, "Confirm your email");
    if (!mail) throw new Error(`No confirmation email for ${person.email}`);
    await asBrowser(mail.link, { jar: new Map() });
    const row = await userByEmail(person.email);
    const now = new Date();
    await db.update(schema.user).set({ adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" }).where(eq(schema.user.id, row.id));
    const signIn = await asApp("/api/auth/sign-in/email", { body: { email: person.email, password: person.password }, jar: person.jar });
    if (signIn.status !== 200) throw new Error(`Could not sign in ${person.email} the app's way: ${signIn.status} ${signIn.text.slice(0, 200)}`);
    return { ...person, id: row.id };
  }

  // The founder's switches exactly as they were, to put back at the end: the row itself as the
  // database writes it out (so not a fraction of a second of its date is lost), or that there was none.
  const [saved] = (await db.execute(sql`select row_to_json(s)::text as row from site_switches s where id = 1`)) as unknown as { row: string }[];
  async function restoreSwitches() {
    await db.transaction(async (tx) => {
      await tx.delete(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));
      if (saved) await tx.execute(sql`insert into site_switches select * from json_populate_record(null::site_switches, ${saved.row}::json)`);
    });
  }

  // Is the app that is running at BASE really working on this same database? A wrong port would
  // otherwise let this script make accounts in one database and clean up in another. A switch is
  // turned here, the app is asked whether it sees it, and the switch is put back.
  {
    let sees = false;
    try {
      await setSwitches({ appOldestVersion: "9000.0.0" });
      const high = await asApp("/api/app/start");
      await setSwitches({ appOldestVersion: "" });
      const none = await asApp("/api/app/start");
      // Two plain answers, saying the opposite of each other, each as the switch stood. Nothing less counts.
      sees = high.status === 200 && none.status === 200 && (high.json as AppStart | null)?.updateNeeded === true && (none.json as AppStart | null)?.updateNeeded === false;
    } finally {
      await restoreSwitches();
    }
    if (!sees) throw new Error(`The app at ${BASE} does not see changes made in the database "${database}". It is running against another database; nothing was changed there.`);
  }

  try {
    // ----------------------------------------------------------------------
    console.log("\n1. What comes in the app's way, and what does not");
    await freshLimits();
    {
      const { reply, body } = await start();
      check("the opening address answers the app, with nobody logged in", reply.status === 200 && body?.me === null, `${reply.status}`);
      check("its answer may not be kept by anything in between", reply.headers["cache-control"] === "private, no-store", String(reply.headers["cache-control"]));
      check("it names the terms in force", body?.termsVersion === TERMS_VERSION);

      const bare = await plain("/api/app/start");
      check("without the app's header it is refused", bare.status === 403 && refusal(bare) === "not_the_app", refusal(bare));
      const malformed = await plain("/api/app/start", { headers: { [APP_HEADER]: "android" } });
      check("a header that is not in the app's form is refused", refusal(malformed) === "not_the_app", refusal(malformed));
      for (const mark of ["sec-fetch-site", "sec-fetch-mode", "sec-fetch-dest"]) {
        const marked = await asApp("/api/app/start", { headers: { [mark]: mark === "sec-fetch-site" ? "same-origin" : "cors" } });
        check(`with the app's header and a browser's mark (${mark}) it is refused`, refusal(marked) === "not_the_app", refusal(marked));
      }
      const fromOurPage = await asBrowser("/api/app/start");
      check("one of our own pages cannot use it either", refusal(fromOurPage) === "not_the_app", refusal(fromOurPage));
    }

    // ----------------------------------------------------------------------
    console.log("\n2. Signing up and signing in from the app");
    await freshLimits();
    const password = strongPassword();
    const one = { name: "Check One", email: address("one"), password, jar: new Map() as Jar };
    {
      const signUp = await asApp("/api/auth/sign-up/email", { body: { name: one.name, email: one.email, password, callbackURL: `${BASE}/welcome` } });
      check("sign-up the app's way is accepted", signUp.status === 200, `${signUp.status} ${signUp.text.slice(0, 120)}`);
      check("signing up gives the app no login", signUp.json?.token === null && signUp.setCookies.length === 0);

      // The link of the sign-up itself, read before anything else can send another.
      const [mail] = await emails(one.email, "Confirm your email");
      const link = new URL(mail?.link ?? "http://none.invalid");
      check("the confirmation link is on the website", link.origin === BASE && link.pathname === "/api/auth/verify-email", mail?.link.slice(0, 60));
      check("and leads on to the website's own 18-and-terms page", link.searchParams.get("callbackURL") === `${BASE}/welcome`, link.searchParams.get("callbackURL") ?? "");

      const early = await asApp("/api/auth/sign-in/email", { body: { email: one.email, password }, jar: one.jar });
      check("the app cannot sign in before the email is confirmed", early.status === 403 && early.json?.code === "EMAIL_NOT_VERIFIED", `${early.status} ${early.json?.code}`);
      check("and the opening address still knows nobody", (await start(one.jar)).body?.me === null);
      const [, resent] = await emails(one.email, "Confirm your email", 2);
      check("that attempt sends the link again, and it too leads to the website", Boolean(resent) && new URL(resent.link).origin === BASE && new URL(resent.link).searchParams.get("callbackURL") === "/", resent?.link.slice(0, 80));

      const browser: Jar = new Map();
      const confirmed = await asBrowser(mail.link, { jar: browser });
      check("opening the link confirms the address and goes on to the website's page", confirmed.status === 302 && confirmed.location === `${BASE}/welcome`, `${confirmed.status} ${confirmed.location}`);
      const inBrowser = await asBrowser("/api/auth/get-session", { jar: browser });
      check("it signs in the browser that opened it, as that person", (inBrowser.json?.user as { email?: string } | undefined)?.email === one.email);
      check("and not the app", (await start(one.jar)).body?.me === null);

      const signIn = await asApp("/api/auth/sign-in/email", { body: { email: one.email, password }, jar: one.jar });
      check("after confirming, the app signs in with the password", signIn.status === 200 && one.jar.size > 0, `${signIn.status}`);
      check("signing in sends the app nowhere", signIn.json?.redirect !== true && !signIn.location, JSON.stringify(signIn.json?.redirect));
      const { reply, body } = await start(one.jar);
      check("the opening address now knows the person", reply.status === 200 && body?.me?.email === one.email, `${reply.status}`);
      check("it says where to write to Connect", typeof body?.supportEmail === "string" && body.supportEmail.includes("@"));
      check("and that 18-and-terms is still to do", body?.me?.next === "welcome");
      check("it sends exactly the fields the app needs", Object.keys(body?.me ?? {}).sort().join(",") === "email,host,id,name,next,paused,timeZone", Object.keys(body?.me ?? {}).join(","));

      // The "18 or older and terms" step, done from the app (plans/45-phone-apps/03-signing-in.md).
      const row = await userByEmail(one.email);
      // Nothing of the step, and nothing else of the row the step writes, may differ from before.
      const stepFields = (u: typeof row) => JSON.stringify([u.adultConfirmedAt, u.termsAcceptedAt, u.termsVersion, u.timeZone, u.updatedAt.getTime()]);
      const asItWas = stepFields(row);
      const untouched = async () => stepFields(await userByEmail(one.email)) === asItWas && row.adultConfirmedAt === null && row.termsAcceptedAt === null && row.termsVersion === null;
      const shown = await asApp("/api/app/welcome", { jar: one.jar });
      const step = shown.json as AppWelcome | null;
      // The documents the step showed, as the app sends them back: their names and versions (plans/46-agreements-live.md, decision 7).
      const agreed = (step?.agreements ?? []).map(({ name, version }) => ({ name, version }));
      check("the step names the three general documents, each with its version and the address of exactly that version", step?.agreements.map((a) => a.name).join() === "terms-of-service,payment-terms,community-rules" && step.agreements.every((a) => a.title.length > 0 && a.href.endsWith(`?version=${a.version}`)), JSON.stringify(step?.agreements));
      check("the step tells the app what to show", shown.status === 200 && step?.done === false && step.returning === false && Array.isArray(step.timeZones) && step.timeZones.includes("America/New_York") && step.timeZones.includes("UTC"), `${shown.status}`);
      // The step's own words come from the server, the same as on the website's page (plans/91). Nothing is announced
      // on the step any more: the place for it stays, empty, for copies of the app that are already installed.
      check("the step has exactly the parts the app knows", Object.keys(step ?? {}).sort().join(",") === "adult,agreements,button,coming,done,returning,sentence,timeZone,timeZones,title,whole,words", Object.keys(step ?? {}).join(","));
      check("it says its own words, as for a first sign-up, and asks for the tick", step?.title === "One last step" && step.words.startsWith("Welcome, ") && step.sentence === 'By pressing "Finish sign-up" you agree to the' && step.button === "Finish sign-up" && step.adult === true, JSON.stringify([step?.title, step?.words, step?.sentence, step?.button, step?.adult]));
      check("and announces nothing", Array.isArray(step?.coming) && step.coming.length === 0, JSON.stringify(step?.coming));
      check("nobody signed in is refused at the step", refusal(await asApp("/api/app/welcome")) === "not_signed_in" && refusal(await asApp("/api/app/welcome", { body: { adult: true, agreements: agreed, timeZone: "UTC" } })) === "not_signed_in");
      check("a browser cannot do the step through the app's address", refusal(await asBrowser("/api/app/welcome", { body: { adult: true, agreements: agreed, timeZone: "UTC" }, jar: browser })) === "not_the_app");
      for (const [label, body] of [
        ["without 18 or older", { agreements: agreed, timeZone: "America/New_York" }],
        ["with the box sent as a word, not as ticked", { adult: "on", agreements: agreed, timeZone: "America/New_York" }],
        ["with nothing sent", {}],
        ["with something that is not an answer at all", "adult=on&terms=on"],
      ] as const) {
        const tried = await asApp("/api/app/welcome", { body, jar: one.jar });
        check(`the step is refused ${label}`, tried.status === 400 && refusal(tried) === "not_valid" && (tried.json as Refusal).error.message === "Please tick the box to continue.", `${tried.status} ${refusal(tried)}`);
      }
      // What a person was shown has to be said. A "yes" alone, as an older copy of the app sent it, is not proof of that.
      for (const [label, body] of [
        ["without the documents it showed", { adult: true, timeZone: "America/New_York" }],
        ["with only a yes to the terms, as an older copy of the app sent it", { adult: true, terms: true, timeZone: "America/New_York" }],
        ["with an older version of one document", { adult: true, agreements: agreed.map((a, index) => (index === 0 ? { ...a, version: "2020-01-01" } : a)), timeZone: "America/New_York" }],
        ["with only two of the three documents", { adult: true, agreements: agreed.slice(0, 2), timeZone: "America/New_York" }],
      ] as const) {
        const tried = await asApp("/api/app/welcome", { body, jar: one.jar });
        check(`the step is refused ${label}, and the app is told to show it again`, tried.status === 400 && refusal(tried) === "not_valid" && (tried.json as Refusal).error.message === "The documents changed while this page was open. Please read them again.", `${tried.status} ${refusal(tried)}`);
      }
      check("and nothing was written by any of those", await untouched());

      // Someone signed in whose address is not confirmed (it cannot happen by signing in; made by hand here).
      await db.update(schema.user).set({ emailVerified: false }).where(eq(schema.user.id, row.id));
      try {
        const unconfirmed = await asApp("/api/app/welcome", { body: { adult: true, agreements: agreed, timeZone: "America/New_York" }, jar: one.jar });
        check("the step is refused while the email address is not confirmed", unconfirmed.status === 403 && refusal(unconfirmed) === "confirm_email", `${unconfirmed.status} ${refusal(unconfirmed)}`);
        check("and nothing was written", await untouched());
      } finally {
        await db.update(schema.user).set({ emailVerified: true }).where(eq(schema.user.id, row.id));
      }

      // Two requests at the same moment, with different time zones: the step is written once, by one of them.
      const before = Date.now();
      const [did, twin] = await Promise.all([
        asApp("/api/app/welcome", { body: { adult: true, agreements: agreed, timeZone: "America/New_York" }, jar: one.jar }),
        asApp("/api/app/welcome", { body: { adult: true, agreements: agreed, timeZone: "Europe/London" }, jar: one.jar }),
      ]);
      check("two requests at the same moment are both answered as done", twin.status === 200 && (twin.json as AppWelcomeDone | null)?.done === true, `${twin.status}`);
      check("with 18 or older, the documents shown and a time zone, the step is done", did.status === 200 && (did.json as AppWelcomeDone | null)?.done === true, `${did.status}`);
      const written = await userByEmail(one.email);
      const fresh = (at: Date | null) => at !== null && at.getTime() >= before - 2000 && at.getTime() <= Date.now() + 2000;
      check("it wrote what the website's own form writes: both times, the terms in force, the time zone", fresh(written.adultConfirmedAt) && fresh(written.termsAcceptedAt) && written.termsVersion === TERMS_VERSION && (written.timeZone === "America/New_York" || written.timeZone === "Europe/London"), String(written.timeZone));
      const lines = await db.select().from(schema.agreementAcceptances).where(eq(schema.agreementAcceptances.userId, row.id));
      check("and one line of proof for each of the three documents, written once although two requests came", lines.length === 3 && lines.every((line) => line.occasion === "sign_up" && line.acceptedAt.getTime() === written.termsAcceptedAt?.getTime()), JSON.stringify(lines.map((l) => [l.document, l.version, l.occasion])));
      // Whichever of the two came first wrote; the other changed nothing.
      const won = written.timeZone;
      check("the step stands as one piece: both boxes carry the same moment", written.adultConfirmedAt?.getTime() === written.termsAcceptedAt?.getTime());
      const again = await asApp("/api/app/welcome", { body: { adult: true, agreements: agreed, timeZone: "Asia/Tokyo" }, jar: one.jar });
      const second = await userByEmail(one.email);
      check("doing it a second time answers the same and changes nothing", again.status === 200 && (again.json as AppWelcomeDone | null)?.done === true && second.timeZone === won && second.termsAcceptedAt?.getTime() === written.termsAcceptedAt?.getTime());
      check("the step now says it is done", ((await asApp("/api/app/welcome", { jar: one.jar })).json as AppWelcome | null)?.done === true);
      const after = (await start(one.jar)).body;
      check("once 18-and-terms is done, nothing stands before the home page", after?.me?.next === null && after?.me?.host === null && after?.me?.timeZone === won);

      // The terms changed since she accepted: the step comes back, and says so.
      await db.update(schema.user).set({ termsVersion: "an-older-version" }).where(eq(schema.user.id, row.id));
      const older = (await asApp("/api/app/welcome", { jar: one.jar })).json as AppWelcome | null;
      check("after the terms change, the step is asked again and says she accepted before", (await start(one.jar)).body?.me?.next === "welcome" && older?.done === false && older.returning === true && older.timeZone === won);
      // While she still has terms to accept (plans/91): a host page that cannot be shown to a guest answers "accept
      // first", not "not found"; and "End call now" still gets through the door, since a new version can take
      // effect in the middle of a call (the call asked for here does not exist, which is what it then says).
      check("with terms to accept, a host page that cannot be shown says to accept first", refusal(await asApp(`/api/app/hosts/nobody${RUN}`, { jar: one.jar })) === "welcome_needed");
      check("and End call now is not stopped at the door", refusal(await asApp(`/api/app/calls/${randomUUID()}/end-now`, { body: {}, jar: one.jar })) === "not_found");
      // Nor is what follows it: the screen with the three choices, blocking, and the report form. The first two answer
      // as for a call that is not hers; the report form answers in its own way; none says "accept first".
      {
        const nobodysCall = randomUUID();
        const after = [
          refusal(await asApp(`/api/app/calls/${nobodysCall}/ended`, { jar: one.jar })),
          refusal(await asApp(`/api/app/calls/${nobodysCall}/block`, { body: {}, jar: one.jar })),
          refusal(await asApp(`/api/app/report?call=${nobodysCall}`, { jar: one.jar })),
        ];
        check("nor are the steps after it: the three choices, blocking, the report form", after[0] === "not_found" && after[1] === "not_found" && after.every((code) => code !== "welcome_needed" && code !== "not_signed_in"), JSON.stringify(after));
        // The notes a call's screen sends about the connection are a safety address too (plans/184): they must not
        // stop in the middle of a call. A call that is not hers is "not found" (a bare status: nothing waits for it).
        const notes = await asApp(`/api/app/calls/${nobodysCall}/quality`, { body: {}, jar: one.jar });
        check("nor are a call's notes about the connection", notes.status === 404 && refusal(notes) !== "welcome_needed", `${notes.status} ${refusal(notes)}`);
        check("an address that is not a safety one is still shut for her", refusal(await asApp("/api/app/home", { jar: one.jar })) === "welcome_needed");
        // Joining a call starts something: it waits for the terms, as before.
        check("and so is joining a call", refusal(await asApp(`/api/app/calls/${nobodysCall}/enter`, { body: {}, jar: one.jar })) === "welcome_needed");
        // Only a report about a call is let through: one about a profile waits until she has accepted, to read and to send.
        const profile = randomUUID();
        check("and so is a report about anything but a call", refusal(await asApp(`/api/app/report?profile=${profile}`, { jar: one.jar })) === "welcome_needed" && refusal(await asApp("/api/app/report", { body: { place: "profile", id: profile, reason: "other", text: "" }, jar: one.jar })) === "welcome_needed");
      }
      // She accepts on a phone that says another zone: the zone she has saved stays.
      const accepted = await asApp("/api/app/welcome", { body: { adult: true, agreements: agreed, timeZone: "Asia/Tokyo" }, jar: one.jar });
      const acceptedRow = await userByEmail(one.email);
      check("accepting again records the terms now in force", accepted.status === 200 && acceptedRow.termsVersion === TERMS_VERSION && (await start(one.jar)).body?.me?.next === null);
      check("and keeps the time zone she had saved, whatever the phone sent this time", acceptedRow.timeZone === won, String(acceptedRow.timeZone));

      // A host whose Host Agreement has a new version (plans/91): the same step comes back for her, with its own
      // words and no tick, and one press settles it. Made by hand: a host page, and a line for an earlier version.
      await db.insert(schema.hostProfiles).values({ userId: row.id, handle: `door${RUN}h`, handleKey: `door${RUN}h`, displayName: "Door Host", pricePer15Cents: 2000, status: "approved", usConfirmedAt: new Date() });
      await db.insert(schema.agreementAcceptances).values({ userId: row.id, document: "host-agreement", version: "2026-11-20", occasion: "host_application", acceptedAt: new Date() });
      try {
        const hostStep = (await asApp("/api/app/welcome", { jar: one.jar })).json as AppWelcome | null;
        check("a host whose Host Agreement has a new version is asked on the same step: its own words, no tick, and only that document", (await start(one.jar)).body?.me?.next === "welcome" && hostStep?.done === false && hostStep.title === "We have updated the Host Agreement" && hostStep.button === "Accept the new version" && hostStep.adult === false && hostStep.agreements.map((a) => a.name).join() === "host-agreement", JSON.stringify([hostStep?.title, hostStep?.adult, hostStep?.agreements.map((a) => a.name)]));
        check("the general documents alone are refused for it, and she is still asked", refusal(await asApp("/api/app/welcome", { body: { adult: true, agreements: agreed, timeZone: "UTC" }, jar: one.jar })) === "not_valid" && (await start(one.jar)).body?.me?.next === "welcome");
        const hostAgreed = (hostStep?.agreements ?? []).map(({ name, version }) => ({ name, version }));
        const hostDone = await asApp("/api/app/welcome", { body: { agreements: hostAgreed, timeZone: "UTC" }, jar: one.jar });
        const hostLines = await db.select().from(schema.agreementAcceptances).where(and(eq(schema.agreementAcceptances.userId, row.id), eq(schema.agreementAcceptances.document, "host-agreement"), eq(schema.agreementAcceptances.occasion, "host_new_version")));
        check("one press, without the tick, writes her line for the version shown, and nothing stands before the home page again", hostDone.status === 200 && hostLines.length === 1 && hostLines[0].version === hostAgreed[0]?.version && (await start(one.jar)).body?.me?.next === null, `${hostDone.status} ${hostLines.length}`);
      } finally {
        // What follows is about someone who is not a host.
        await db.delete(schema.agreementAcceptances).where(and(eq(schema.agreementAcceptances.userId, row.id), eq(schema.agreementAcceptances.document, "host-agreement")));
        await db.delete(schema.hostProfiles).where(eq(schema.hostProfiles.userId, row.id));
      }

      // The time zone is never a reason to refuse: nobody is asked for one, the phone sends its own, and one that is
      // missing or is no zone at all is simply not saved. Tried on her own line, set each time as if she had no zone
      // and still had the step to do.
      for (const [label, zone] of [["that is no zone", "Mars/Olympus"], ["that is empty", ""], ["written the wrong way", "america/new_york "], ["sent as nothing", null], ["left out", undefined]] as const) {
        await db.update(schema.user).set({ termsVersion: "an-older-version", timeZone: null }).where(eq(schema.user.id, row.id));
        const tried = await asApp("/api/app/welcome", { body: { adult: true, agreements: agreed, ...(zone === undefined ? {} : { timeZone: zone }) }, jar: one.jar });
        const rowNow = await userByEmail(one.email);
        check(`with a time zone ${label}, the step is done all the same and no zone is saved`, tried.status === 200 && (tried.json as AppWelcomeDone | null)?.done === true && rowNow.termsVersion === TERMS_VERSION && rowNow.timeZone === null, `${tried.status} ${rowNow.timeZone}`);
      }
      // Her own zone back, for the rest of this run.
      await db.update(schema.user).set({ timeZone: won }).where(eq(schema.user.id, row.id));

      // The sign-in is read from the app's own header only. A browser's cookie is never looked at.
      const cookieOnly = await plain("/api/app/start", { headers: { [APP_HEADER]: "android 1.0.0", cookie: asCookie(browser) } });
      check("a browser's login cookie, even with the app's header added, is read as nobody", cookieOnly.status === 200 && (cookieOnly.json as AppStart | null)?.me === null, cookieOnly.text.slice(0, 60));
      const both = await plain("/api/app/start", { headers: { [APP_HEADER]: "android 1.0.0", cookie: asCookie(browser), [SIGN_IN_HEADER]: "better-auth.session_token=not-a-login" } });
      check("and it does not stand in for a sign-in header that is not a login", (both.json as AppStart | null)?.me === null);
    }

    // ----------------------------------------------------------------------
    console.log("\n2b. The tick and the documents on the sign-up form itself (plans/112-sign-up-on-one-page.md)");
    await freshLimits();
    {
      const asked = await asApp("/api/app/sign-up");
      const form = asked.json as AppSignUpStep | null;
      check("the app is told what the form shows: the tick, a sentence that names the button, and the three documents, each with the address of exactly its version", asked.status === 200 && form?.adult === "I am 18 or older." && form.button === "Create account" && form.sentence === 'By pressing "Create account" you agree to the' && form.agreements.map((a) => a.name).join() === "terms-of-service,payment-terms,community-rules" && form.agreements.every((a) => a.title.length > 0 && a.href.endsWith(`?version=${a.version}`)), `${asked.status} ${asked.text.slice(0, 120)}`);
      check("exactly those parts, and nothing else", Object.keys(form ?? {}).sort().join(",") === "adult,agreements,button,sentence,whole", Object.keys(form ?? {}).join(","));
      check("a browser is refused at the app's address", refusal(await asBrowser("/api/app/sign-up")) === "not_the_app");
      const agreed = (form?.agreements ?? []).map(({ name, version }) => ({ name, version }));

      /** Signs up the app's way with what the form sent along, confirms the address in a browser and signs in the app's way. */
      async function signedUpWith(name: string, sentAlong: Record<string, unknown>) {
        const person = { email: address(name), password: strongPassword(), jar: new Map() as Jar };
        const made = await asApp("/api/auth/sign-up/email", { body: { name: `Check ${name}`, email: person.email, password: person.password, callbackURL: `${BASE}/welcome`, ...sentAlong } });
        const [mail] = await emails(person.email, "Confirm your email");
        if (!mail) throw new Error(`No confirmation email for ${person.email}`);
        // As the account stands once it is made, before its address is confirmed. The acceptance is written beside the
        // sign-up's answer, not before it (the answer must not take longer for a new address), so it is given a moment.
        let before = await userByEmail(person.email);
        for (let i = 0; i < 15 && sentAlong.adult === true && !before?.adultConfirmedAt; i++) {
          await pause(200);
          before = await userByEmail(person.email);
        }
        if (sentAlong.adult !== true) await pause(600);
        before = await userByEmail(person.email);
        // The lines of proof as they stand at that same moment, before the address is confirmed.
        const proof = before ? await db.select().from(schema.agreementAcceptances).where(eq(schema.agreementAcceptances.userId, before.id)) : [];
        await asBrowser(mail.link, { jar: new Map() });
        await asApp("/api/auth/sign-in/email", { body: { email: person.email, password: person.password }, jar: person.jar });
        const next = (await start(person.jar)).body?.me?.next;
        // Read once more at the very end: a pause alone does not prove that a write started beside the answer has
        // finished, so a case that must write nothing is also looked at after everything else has happened.
        const after = await userByEmail(person.email);
        const proofAfter = after ? await db.select().from(schema.agreementAcceptances).where(eq(schema.agreementAcceptances.userId, after.id)) : [];
        return { made, before, proof, after, proofAfter, next };
      }

      const whole = await signedUpWith("form-whole", { adult: true, agreements: agreed, timeZone: "Europe/Lisbon" });
      const lines = whole.proof;
      check("a sign-up that carries the tick and the documents is written as accepted when the account is made, before the address is confirmed", whole.made.status === 200 && whole.before?.emailVerified === false && whole.before.adultConfirmedAt !== null && whole.before.termsVersion === TERMS_VERSION && whole.before.timeZone === "Europe/Lisbon", JSON.stringify([whole.made.status, whole.before?.termsVersion, whole.before?.timeZone]));
      check("with one line of proof for each of the three documents, as a sign-up", lines.length === 3 && lines.every((line) => line.occasion === "sign_up" && agreed.some((a) => a.name === line.document && a.version === line.version)), `${lines.length}`);
      check("once the address is confirmed nothing stands before the home page: no welcome step", whole.next === null, String(whole.next));

      for (const [label, name, sentAlong] of [
        ["without the tick", "form-no-tick", { agreements: agreed, timeZone: "UTC" }],
        ["with the tick sent as a word, not as ticked", "form-word", { adult: "on", agreements: agreed }],
        ["with no documents named", "form-none", { adult: true }],
        ["with an older version of one document", "form-older", { adult: true, agreements: agreed.map((a, index) => (index === 0 ? { ...a, version: "2020-01-01" } : a)) }],
        ["as a copy of the app that is already installed sends it", "form-old-app", {}],
      ] as const) {
        const one = await signedUpWith(name, sentAlong);
        check(`${label}: the account is made all the same, nothing is written as accepted, and the welcome step asks`, one.made.status === 200 && one.before?.adultConfirmedAt === null && one.before.termsAcceptedAt === null && one.before.termsVersion === null && one.proof.length === 0 && one.after?.adultConfirmedAt === null && one.after.termsVersion === null && one.proofAfter.length === 0 && one.next === "welcome", JSON.stringify([one.made.status, one.before?.termsVersion, one.proof.length, one.after?.termsVersion, one.proofAfter.length, one.next]));
      }
    }

    // ----------------------------------------------------------------------
    console.log("\n3. Emailed links can only lead to the website");
    await freshLimits();
    {
      for (const destination of ["connect://welcome", "connect://", "exp://127.0.0.1:8081/--/welcome", "https://evil.test/welcome", "//evil.test/welcome", "/.//evil.test", "/%2Fevil.test", "/\\evil.test"]) {
        const email1 = address(`dest-${randomUUID().slice(0, 6)}`);
        const reply = await asApp("/api/auth/sign-up/email", { body: { name: "Check Dest", email: email1, password: strongPassword(), callbackURL: destination } });
        check(`sign-up asking for a link to ${destination} is refused`, reply.status === 403 && !(await userByEmail(email1)), `${reply.status}`);
      }
      const reset = await asApp("/api/auth/request-password-reset", { body: { email: one.email, redirectTo: "connect://reset-password" } });
      check("a reset asking for a link into the app is refused", reset.status === 403, `${reset.status}`);
      const again = await asApp("/api/auth/send-verification-email", { body: { email: one.email, callbackURL: "connect://welcome" } });
      check("so is 'send it again' asking for a link into the app", again.status === 403, `${again.status}`);

      // Real links, changed by hand.
      const two = { email: address("two"), password: strongPassword() };
      await asApp("/api/auth/sign-up/email", { body: { name: "Check Two", email: two.email, password: two.password, callbackURL: `${BASE}/welcome` } });
      const [mail] = await emails(two.email, "Confirm your email");
      for (const destination of ["connect://welcome", "/.//evil.test", "https://evil.test/"]) {
        const changed = new URL(mail.link);
        changed.searchParams.set("callbackURL", destination);
        const opened = await asBrowser(changed.toString(), { jar: new Map() });
        check(`a confirmation link changed to land at ${destination} is refused, with no way on`, opened.status === 403 && !opened.location, `${opened.status} ${opened.location ?? ""}`);
      }
      check("and none of them confirmed anything", (await userByEmail(two.email))?.emailVerified === false);
      // The same with a key that is no longer good: the login tool then sends the person on with an error, and that too must stay on the website.
      const broken = new URL(mail.link);
      broken.searchParams.set("token", `${broken.searchParams.get("token")!.slice(0, -6)}abcdef`);
      const brokenOpened = await asBrowser(broken.toString(), { jar: new Map() });
      check("a link with a bad key sends on to the website's page with the error, nowhere else", (brokenOpened.location ?? "").startsWith(`${BASE}/welcome?error=`), `${brokenOpened.status} ${brokenOpened.location ?? ""}`);
      broken.searchParams.set("callbackURL", "/.//evil.test");
      const brokenElsewhere = await asBrowser(broken.toString(), { jar: new Map() });
      check("and a bad key with a changed landing is refused outright", brokenElsewhere.status === 403 && !brokenElsewhere.location, `${brokenElsewhere.status} ${brokenElsewhere.location ?? ""}`);

      // The reset link, as the website asks for it and as the email carries it.
      const three = await newPerson("reset");
      check("(the person whose password is about to be reset is signed in on the app)", (await start(three.jar)).body?.me?.email === three.email);
      const asked = await asBrowser("/api/auth/request-password-reset", { body: { email: three.email, redirectTo: "/reset-password" } });
      check("the website's own way of asking for a reset still works", asked.status === 200, `${asked.status}`);
      const [resetMail] = await emails(three.email, "Reset your");
      const resetLink = new URL(resetMail?.link ?? "http://none.invalid");
      check("the reset link is on the website", resetLink.origin === BASE && resetLink.pathname.startsWith("/api/auth/reset-password/"), resetMail?.link.slice(0, 60));
      const elsewhere = new URL(resetLink);
      elsewhere.searchParams.set("callbackURL", "connect://reset-password");
      const refused = await asBrowser(elsewhere.toString(), { jar: new Map() });
      check("a reset link changed to land in the app is refused, and hands its key to nobody", refused.status === 403 && !refused.location, `${refused.status} ${refused.location ?? ""}`);
      const opened = await asBrowser(resetLink.toString(), { jar: new Map() });
      const landing = new URL(opened.location ?? "http://none.invalid", BASE);
      check("the real reset link goes on to the website's new-password page with its key", opened.status === 302 && landing.origin === BASE && landing.pathname === "/reset-password" && Boolean(landing.searchParams.get("token")), `${opened.status} ${opened.location ?? ""}`);
      const done = await asBrowser("/api/auth/reset-password", { body: { newPassword: strongPassword(), token: landing.searchParams.get("token") } });
      check("the password is reset on the website", done.status === 200, `${done.status}`);
      check("and the app's old login no longer works", (await start(three.jar)).body?.me === null);
    }

    // ----------------------------------------------------------------------
    console.log("\n4. What is switched off in the login tool stays off for the app");
    await freshLimits();
    {
      // Written out here on purpose, not read from the app's own list: an address taken off that list by mistake must fail this check.
      const off: { path: string; method: "GET" | "POST"; body?: unknown }[] = [
        { path: "/update-user", method: "POST", body: { name: "Other Name" } },
        { path: "/change-email", method: "POST", body: { newEmail: address("changed"), callbackURL: "/" } },
        { path: "/delete-user", method: "POST", body: { password } },
        { path: "/delete-user/callback?token=abc", method: "GET" },
        { path: "/link-social", method: "POST", body: { provider: "google", callbackURL: "/" } },
        { path: "/unlink-account", method: "POST", body: { providerId: "google" } },
        { path: "/revoke-session", method: "POST", body: { token: "abc" } },
        { path: "/revoke-sessions", method: "POST", body: {} },
        { path: "/revoke-other-sessions", method: "POST", body: {} },
        { path: "/two-factor/disable", method: "POST", body: { password } },
      ];
      for (const { path, method, body } of off) {
        const reply = await asApp(`/api/auth${path}`, { method, body, jar: one.jar });
        check(`${method} ${path.split("?")[0]} is not found, asked the app's way`, reply.status === 404, `${reply.status}`);
      }
      const proxy = await asApp("/api/auth/expo-authorization-proxy?authorizationURL=https%3A%2F%2Fevil.test", { jar: one.jar });
      check("the kit's own address for outside logins does not exist here", proxy.status === 404, `${proxy.status}`);
      check("the person's name is unchanged after all that", (await userByEmail(one.email))?.name === one.name);

      const cookie = asCookie(one.jar);
      const noName = await plain("/api/auth/sign-out", { body: {}, headers: { [APP_HEADER]: "android 1.0.0", cookie } });
      check("a request with a login and no 'where from' at all is refused by the login tool", noName.status === 403, `${noName.status}`);
      const otherName = await plain("/api/auth/sign-out", { body: {}, headers: { [APP_HEADER]: "android 1.0.0", "expo-origin": "evil://", cookie } });
      check("so is one that names another app", otherName.status === 403, `${otherName.status}`);
      const browserWithHeader = await plain("/api/auth/sign-out", { body: {}, headers: { origin: "https://evil.test", "expo-origin": APP_ORIGIN, cookie } });
      check("a browser's own 'where from' is never replaced by the app's name", browserWithHeader.status === 403, `${browserWithHeader.status}`);
      check("and the person is still signed in after all three", (await start(one.jar)).body?.me?.email === one.email);
    }

    // ----------------------------------------------------------------------
    console.log("\n5. The login is extended only by the phone's own request to the login tool");
    {
      const row = await userByEmail(one.email);
      const [session] = await db.select().from(schema.session).where(eq(schema.session.userId, row.id)).orderBy(desc(schema.session.createdAt)).limit(1);
      // As if this login was last used two days ago: 30 days from then is 28 days from now, on the server and on the phone.
      const aged = new Date(Date.now() + 28 * DAY);
      await db.update(schema.session).set({ expiresAt: aged }).where(eq(schema.session.id, session.id));
      const kept = [...one.jar].find(([name]) => name.endsWith("session_token"));
      if (kept) kept[1].until = aged.getTime();
      const onServer = async () => (await db.select({ expiresAt: schema.session.expiresAt }).from(schema.session).where(eq(schema.session.id, session.id)))[0]?.expiresAt.getTime() ?? 0;
      const onPhone = () => [...one.jar].find(([name]) => name.endsWith("session_token"))?.[1].until ?? 0;

      const first = await start(one.jar);
      check("an ordinary request of the app still works two days on", first.body?.me?.email === one.email);
      check("it does not extend the login on the server", (await onServer()) === aged.getTime(), `${await onServer()} vs ${aged.getTime()}`);
      check("nor hand out a renewed one", first.reply.setCookies.length === 0 && onPhone() === aged.getTime());

      const before = Date.now();
      const renewed = await asApp("/api/auth/get-session", { jar: one.jar });
      const server = await onServer();
      const thirtyDays = (at: number) => Math.abs(at - (before + 30 * DAY)) < 5 * 60_000;
      check("the phone's own request to the login tool extends it on the server, to 30 days from now", renewed.status === 200 && thirtyDays(server), new Date(server).toISOString());
      check("and the phone is handed a login it keeps just as long", renewed.setCookies.some((cookie) => /session_token=/.test(cookie)) && thirtyDays(onPhone()), new Date(onPhone()).toISOString());
      check("which the phone then uses", (await start(one.jar)).body?.me?.email === one.email);
    }

    // ----------------------------------------------------------------------
    console.log("\n6. The switches for the apps");
    {
      // Before the founder has saved anything there is no row at all.
      await db.delete(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));
      const none = (await start()).body!;
      check("with no switch ever saved: memberships off (nobody joins in an app before part 13c), tips off, available now on, nobody too old", none.switches.memberships === "off" && none.switches.tips === false && none.switches.availableNow === true && none.updateNeeded === false, JSON.stringify(none));
      // A row made by something else, with the apps' fields left to the database's own starting values.
      await db.insert(schema.siteSwitches).values({ id: 1 });
      const [bornRow] = await db.select().from(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));
      check("the database starts the apps' switches as: memberships off, tips off, available now on, no oldest version", bornRow.appMemberships === "off" && bornRow.appTips === false && bornRow.appAvailableNow === true && bornRow.appOldestVersion === "", JSON.stringify([bornRow.appMemberships, bornRow.appTips, bornRow.appAvailableNow, bornRow.appOldestVersion]));
      const born = (await start()).body!;
      check("the database's own starting values say the same", JSON.stringify(born.switches) === JSON.stringify(none.switches) && born.updateNeeded === false, JSON.stringify(born.switches));

      await setSwitches({ appMemberships: "use_only", appAvailableNow: false, appOldestVersion: "0.9.0", joiningOff: true });
      await setSwitches({ appTips: true });
      const kept = await switches();
      check("the tips switch for the apps is saved", kept.appTips === true && (await db.select().from(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1)))[0].appTips === true);
      check("saving one switch leaves every other as it was", kept.appMemberships === "use_only" && kept.appAvailableNow === false && kept.appOldestVersion === "0.9.0" && kept.joiningOff === true && kept.memberships === "everyone", JSON.stringify(kept));
      const told = (await start()).body!;
      check("the app is told the middle position of memberships and that 'available now' is off", told.switches.memberships === "use_only" && told.switches.availableNow === false);
      // Tips reach the apps only with both switches on: the website's own (plan 44) and the apps'.
      const tipsTold = async (website: boolean, apps: boolean) => {
        await setSwitches({ tipsOff: !website, appTips: apps });
        return (await start()).body!.switches.tips;
      };
      const both = await tipsTold(true, true);
      const onlyWebsite = await tipsTold(true, false);
      const onlyApps = await tipsTold(false, true);
      const neither = await tipsTold(false, false);
      check("tips reach the apps only when the website's own tip switch and the apps' switch are both on", both === true && onlyWebsite === false && onlyApps === false && neither === false, JSON.stringify([both, onlyWebsite, onlyApps, neither]));
      await setSwitches({ tipsOff: false, joiningOff: false, appTips: false, appAvailableNow: true });

      await setSwitches({ appMemberships: "off" });
      check("memberships off for the apps alone are off in the apps", (await start()).body!.switches.memberships === "off" && (await switches()).memberships === "everyone");
      await setSwitches({ appMemberships: "on", memberships: "off" });
      check("memberships off for everyone are off in the apps, whatever the apps' switch says", (await start()).body!.switches.memberships === "off");
      await setSwitches({ memberships: "everyone", requestsOff: true });
      check("'no new requests' also takes 'available now' out of the apps", (await start()).body!.switches.availableNow === false);
      await setSwitches({ requestsOff: false });

      await setSwitches({ appOldestVersion: "1.0.1" });
      const old = await start();
      check("a copy older than the oldest allowed is told to update, by the one address that still answers it", old.reply.status === 200 && old.body?.updateNeeded === true);
      const newer = await start(undefined, { [APP_HEADER]: "android 1.0.1" });
      check("a copy that is new enough is not", newer.body?.updateNeeded === false);
      await db.update(schema.siteSwitches).set({ appOldestVersion: "soon" }).where(eq(schema.siteSwitches.id, 1));
      check("an oldest version that is not a version locks nobody out", (await start()).body?.updateNeeded === false);
      await db.update(schema.siteSwitches).set({ appMemberships: "sometimes" }).where(eq(schema.siteSwitches.id, 1));
      check("a memberships position that is not one of the three counts as off", (await start()).body!.switches.memberships === "off");
      await restoreSwitches();
    }

    // ----------------------------------------------------------------------
    console.log("\n7. A paused account, and a closed account");
    await freshLimits();
    {
      const four = await newPerson("four");
      // (plans/45-phone-apps/09a-what-is-built-put-right.md, decision 3. Until that part this check expected the app to
      // be sent the stored reason of a pause; that is turned round.) The reason is typed by a person at Connect, here
      // about a diary post: none of its words may be anywhere in the opening answer.
      const typed = `No scams. The diary post of 3 March asked contributors of the project for a tip outside ${APP_NAME}.`;
      await db.update(schema.user).set({ pausedAt: new Date(), pausedReason: typed }).where(eq(schema.user.id, four.id));
      const pausedStart = await start(four.jar);
      const told = pausedStart.body?.me;
      check("a paused account is told that it is paused", pausedStart.reply.status === 200 && told?.paused === true);
      check("and is not sent the reason: no field for it, and none of the typed words anywhere in the answer", told !== null && told !== undefined && !("pausedReason" in told) && Object.keys(told).sort().join(",") === "email,host,id,name,next,paused,timeZone" && !new RegExp(`scam|diary|contributor|project|\\btip\\b|outside ${APP_NAME}|3 March`, "i").test(pausedStart.reply.text), pausedStart.reply.text.slice(0, 200));
      check("the answer says where to write, which the app shows a paused person", typeof pausedStart.body?.supportEmail === "string" && pausedStart.body.supportEmail.includes("@"));
      const webPaused = await asBrowser("/paused", { jar: four.jar });
      check("the website's own page still shows the reason as it was typed", webPaused.status === 200 && webPaused.text.includes(`The diary post of 3 March asked contributors of the project for a tip outside ${APP_NAME}.`), `${webPaused.status}`);
      await db.update(schema.user).set({ pausedAt: null, pausedReason: null }).where(eq(schema.user.id, four.id));

      // What a wrong password looks like on the wire: the measure for everything a closed account gets.
      const wrong = await asApp("/api/auth/sign-in/email", { body: { email: four.email, password: strongPassword() }, jar: new Map() });
      const same = (reply: Reply) => reply.status === wrong.status && reply.text === wrong.text && reply.setCookies.length === 0;
      check("a wrong password gets the login tool's ordinary answer", wrong.status === 401 && wrong.json?.code === "INVALID_EMAIL_OR_PASSWORD", `${wrong.status} ${wrong.json?.code}`);

      const guest = await start();
      await closing.closeAccount({ userId: four.id, by: four.id });
      const closed = await start(four.jar);
      check("a closed account's old login is answered exactly as nobody is", closed.reply.status === guest.reply.status && closed.reply.text === guest.reply.text, closed.reply.text.slice(0, 80));
      const rightPassword = await asApp("/api/auth/sign-in/email", { body: { email: four.email, password: four.password }, jar: new Map() });
      check("signing in to it with the right password is answered exactly as a wrong password is", same(rightPassword), `${rightPassword.status} ${rightPassword.text.slice(0, 80)}`);
      const fromBrowser = await asBrowser("/api/auth/sign-in/email", { body: { email: four.email, password: four.password, callbackURL: "/" }, jar: new Map() });
      const wrongInBrowser = await asBrowser("/api/auth/sign-in/email", { body: { email: four.email, password: `not-${four.password}`, callbackURL: "/" }, jar: new Map() });
      // Answered alike is not enough: neither answer may hand out a login.
      const noLogin = (reply: Reply) => !reply.setCookies.some((cookie) => /session_token=[^;]+/.test(cookie) && !/max-age=0/i.test(cookie));
      check("in a browser too, exactly as a wrong password there, and no login is handed out", fromBrowser.status === wrong.status && fromBrowser.text === wrong.text && fromBrowser.status === wrongInBrowser.status && fromBrowser.text === wrongInBrowser.text && noLogin(fromBrowser) && noLogin(wrongInBrowser) && noLogin(rightPassword), `${fromBrowser.status} ${fromBrowser.text.slice(0, 80)}`);
      const otherCase = await asApp("/api/auth/sign-in/email", { body: { email: four.email.toUpperCase(), password: four.password }, jar: new Map() });
      check("and written in capital letters", same(otherCase), `${otherCase.status} ${otherCase.text.slice(0, 80)}`);
      // An address that is not an email address, but that turns into this one when made lower-case
      // (its "k" is the Kelvin sign, not the letter): it must get the same answer whether the account is closed or not.
      const kelvin = (email: string) => email.replace("check-", "chec\u212a-");
      const strange = await asApp("/api/auth/sign-in/email", { body: { email: kelvin(address("nobody-at-all")), password: four.password }, jar: new Map() });
      const strangeClosed = await asApp("/api/auth/sign-in/email", { body: { email: kelvin(four.email), password: four.password }, jar: new Map() });
      check("an address with a letter that is not a plain one is turned away the same for a closed account as for any other", kelvin(four.email).toLowerCase() === four.email && strangeClosed.status === strange.status && strangeClosed.text === strange.text, `${strangeClosed.status} vs ${strange.status}`);

      // Closed before its email was ever confirmed: no "confirm your email" answer, and no new confirmation email.
      const five = { email: address("five"), password: strongPassword() };
      await asApp("/api/auth/sign-up/email", { body: { name: "Check Five", email: five.email, password: five.password, callbackURL: `${BASE}/welcome` } });
      await emails(five.email, "Confirm your email");
      const fiveRow = await userByEmail(five.email);
      await closing.closeAccount({ userId: fiveRow.id, by: fiveRow.id });
      const unconfirmed = await asApp("/api/auth/sign-in/email", { body: { email: five.email, password: five.password }, jar: new Map() });
      check("an account closed before it was confirmed is answered as a wrong password too", same(unconfirmed), `${unconfirmed.status} ${unconfirmed.text.slice(0, 80)}`);
      await pause(1200);
      check("and is not sent the confirmation again", (await emails(five.email, "Confirm your email")).length === 1);
    }
  } finally {
    // Each thing is put back or removed by itself: one that fails does not stop the others, and is named.
    const tidy = async (what: string, work: () => Promise<unknown>) => {
      try {
        await work();
      } catch (error) {
        failures++;
        console.log(` FAIL  cleaning up: ${what}  (${error instanceof Error ? error.message.slice(0, 160) : "unknown error"})`);
      }
    };
    await tidy("the founder's switches as they were", restoreSwitches);
    let ids: string[] = [];
    await tidy("finding this run's people", async () => {
      ids = (await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.email, `check-${RUN}-%`))).map((person) => person.id);
    });
    if (ids.length > 0) {
      // Reset keys that were asked for and never used point at the person by their value.
      await tidy("this run's reset keys", () => db.delete(schema.verification).where(inArray(schema.verification.value, ids)));
      await tidy("this run's host pages", () => db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids)));
      // The lines of proof the "18 and terms" step wrote for them (plans/46-agreements-live.md).
      await tidy("their accepted documents", () => db.delete(schema.agreementAcceptances).where(inArray(schema.agreementAcceptances.userId, ids)));
      await tidy("this run's people", () => db.delete(schema.user).where(inArray(schema.user.id, ids)));
    }
    await tidy("this run's emails", () => db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `check-${RUN}-%`)));
    await tidy("the attempt limits", () => db.delete(schema.rateLimit));
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
