/**
 * Testing tool: asks the app running on this computer to start a connection check, the way the
 * phone app does, and checks the answer (plans/45-phone-apps/09c-the-connection-check.md,
 * decision 2): the pass for a private test room is handed to the app's signed-in person; nobody,
 * a stranger and a browser get none; a paused account and "calls are paused across Connect" get
 * none; the limits are the website's own, counted together with the website's; and the website's
 * own address is as it was. The check itself (sending a picture, reading the reports) happens on
 * a phone and is tried there.
 *
 * It makes real test rooms at the video service (LiveKit) and ends them. It turns the switch for
 * all calls and empties the attempt limits, so it only runs against a database made for checking
 * (its name must end in "_check"). It removes what it made. It never prints a secret, and proves
 * that at its end.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/app-connection-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import http from "node:http";
import { and, desc, eq, like, sql } from "drizzle-orm";
import { APP_ORIGIN } from "../src/lib/auth-rules";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import type { AppConnectionPass, Refusal } from "../src/lib/app-door/types";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const RUN = randomUUID().slice(0, 8);

/** Everything this script prints, kept so that its last check can prove no secret was among it. */
const printed: string[] = [];
function say(line: string) {
  printed.push(line);
  console.log(line);
}
let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  say(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${detail})` : ""}`);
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
    // An answer that never comes does not hang the check (and so its clean-up) for good.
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
function asBrowser(path: string, options: { body?: unknown; jar?: Jar; headers?: Record<string, string> } = {}): Promise<Reply> {
  const headers: Record<string, string> = { origin: BASE, "sec-fetch-site": "same-origin", "sec-fetch-mode": "cors", "sec-fetch-dest": "empty", ...options.headers };
  if (options.jar?.size) headers.cookie = asCookie(options.jar);
  return plain(path, { ...options, headers });
}
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const refusal = (reply: Reply) => (reply.json as Refusal | null)?.error?.code ?? `no code, status ${reply.status}`;
const keys = (value: unknown) => Object.keys((value ?? {}) as object).sort().join(",");
/** What a pass says inside (it is signed, not hidden): under which name, which room, and what it may do there. */
const inside = (token: string) => JSON.parse(Buffer.from(token.split(".")[1] ?? "", "base64url").toString("utf8")) as { sub?: string; exp?: number; video?: Record<string, unknown> };

const TWIN = "/api/app/connection-test";
const WEBSITE = "/api/connection-test";

async function main() {
  requireLocalDatabase();
  const setting = new URL(process.env.DATABASE_URL ?? "");
  for (const override of ["database", "dbname", "host", "hostaddr", "port", "service"]) {
    if (setting.searchParams.has(override)) throw new Error(`DATABASE_URL must name its database in the address itself, not with "?${override}=".`);
  }
  const { db, schema } = await import("../src/db");
  const [{ name: database }] = (await db.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
  if (!database.endsWith("_check")) throw new Error(`This script turns the switch for all calls and empties the attempt limits, so it only runs against a database made for checking (a name ending in "_check"), not "${database}".`);
  const up = await asBrowser("/login").catch(() => null);
  if (!up || up.status !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);
  const { removeTestsOf, SECONDS_APART } = await import("../src/lib/connection/tests");
  const { testRoomOf, roomExists } = await import("../src/lib/video/livekit");
  const { setSwitches, switches } = await import("../src/lib/safety/switches");
  await db.delete(schema.rateLimit);

  const now = new Date();
  const made: string[] = [];
  /** Every secret this run handles (passwords, sign-ins, passes): none of them may be printed. */
  const secrets: string[] = [];
  /** Signs up the app's way, confirms the email in a browser, finishes "18 and terms" (pretended), and signs in the app's way. */
  async function newPerson(name: string) {
    const person = { name: `Checker ${name} ${RUN}`, email: `appconnection-${RUN}-${name}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() as Jar };
    secrets.push(person.password);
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
    secrets.push(...person.jar.values());
    return { ...person, id: row.id };
  }
  const testsOf = (userId: string) => db.select().from(schema.connectionTests).where(eq(schema.connectionTests.userId, userId)).orderBy(desc(schema.connectionTests.startedAt));
  /** Makes this person's tests so far a minute older, so that the next start is not "too soon after the last one". */
  const aMinuteLater = (userId: string) => db.update(schema.connectionTests).set({ startedAt: sql`${schema.connectionTests.startedAt} - interval '60 seconds'` }).where(eq(schema.connectionTests.userId, userId));

  const before = await switches();
  try {
    const person = await newPerson("person");
    const start = (jar?: Jar) => asApp(TWIN, { jar, body: {} });

    // ----------------------------------------------------------------------
    say("\n1. Who gets no pass");
    {
      check("nobody signed in", refusal(await start()) === "not_signed_in");
      // A stranger: a sign-in of the right form that Connect never handed out.
      const stranger: Jar = new Map([...person.jar].map(([name]) => [name, `made-up-${RUN}-not-a-real-sign-in`]));
      check("a stranger, with a sign-in Connect never handed out", refusal(await start(stranger)) === "not_signed_in");
      check("a browser, also one that is logged in as the person", refusal(await asBrowser(TWIN, { jar: person.jar, body: {} })) === "not_the_app");
      // A page that got the app's header through, in a browser too old to add its own marks: its cookie is not read.
      const withHeaderOnly = await plain(TWIN, { body: {}, headers: { [APP_HEADER]: "android 1.0.0", cookie: asCookie(person.jar) } });
      check("a logged-in browser's cookie is never read here, with the app's header or without", refusal(withHeaderOnly) === "not_signed_in");
      await db.update(schema.user).set({ pausedAt: now }).where(eq(schema.user.id, person.id));
      try {
        check("a paused account is turned away at the door, as on the website", refusal(await start(person.jar)) === "paused" && (await asBrowser(WEBSITE, { jar: person.jar, body: {} })).status === 403);
      } finally {
        await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, person.id));
      }
      await setSwitches({ joiningOff: true });
      let off: Reply = { status: 0, json: null, text: "not asked", headers: {} };
      let offOnSite = 0;
      try {
        off = await start(person.jar);
        offOnSite = (await asBrowser(WEBSITE, { jar: person.jar, body: {} })).status;
      } finally {
        await setSwitches({ joiningOff: before.joiningOff });
      }
      check("while calls are paused across Connect: none, said as a switch, as the website's address says it its own way", refusal(off) === "switched_off" && offOnSite === 503, `${refusal(off)} ${offOnSite}`);
      const read = await asApp(TWIN, { jar: person.jar });
      check("it cannot be asked by reading: starting a check is never a plain \"get\"", read.status === 405, String(read.status));
      const appOnSite = await asApp(WEBSITE, { jar: person.jar, body: {} });
      check("the website's own address still takes only what one of our own pages sent: asked the app's way, it refuses", appOnSite.status === 403, String(appOnSite.status));
      check("nothing was written down for any of these", (await testsOf(person.id)).length === 0);
    }

    // ----------------------------------------------------------------------
    say("\n2. The pass for the app's signed-in person");
    {
      const reply = await start(person.jar);
      const pass = reply.json as AppConnectionPass;
      if (reply.status === 200 && typeof pass?.token === "string") secrets.push(pass.token);
      check("the person gets a pass and the video service's address, and nothing else; it is not kept on the way", reply.status === 200 && keys(pass) === "serverUrl,token" && /^wss?:\/\//.test(pass.serverUrl) && String(reply.headers["cache-control"]).includes("no-store"), `${reply.status} ${keys(reply.json)}`);
      const rows = await testsOf(person.id);
      const said = reply.status === 200 ? inside(pass.token) : {};
      const room = rows[0] ? testRoomOf(rows[0].id) : null;
      check("one test is written down for the person, and nothing about an answer", rows.length === 1 && keys(rows[0]) === "id,roomClosedAt,startedAt,userId" && rows[0].roomClosedAt === null, keys(rows[0]));
      check("the pass is for that test's own private room, never a call's, under the test's own name and not the person's account", room !== null && said.video?.room === room.roomName && room.roomName.startsWith("check-") && said.sub === room.identity && said.sub !== person.id);
      check("it can send and cannot receive, and can only be used to connect in its first minute", said.video?.roomJoin === true && said.video?.canPublish === true && said.video?.canSubscribe === false && typeof said.exp === "number" && said.exp - Math.floor(Date.now() / 1000) > 0 && said.exp - Math.floor(Date.now() / 1000) <= 61);
      check("the room is there at the video service", room !== null && (await roomExists(room.roomName)));
      check("no account id and no email address travels", !reply.text.includes(person.id) && !reply.text.includes("@example.test"));

      // ----------------------------------------------------------------------
      say("\n3. The limits are the website's own, counted together");
      const again = await start(person.jar);
      check(`a second start within ${SECONDS_APART} seconds is refused, with a sentence, and nothing is written for it`, again.status === 400 && refusal(again) === "not_valid" && ((again.json as Refusal | null)?.error?.message ?? "").length > 10 && (await testsOf(person.id)).length === 1, `${again.status} ${refusal(again)}`);
      const onSite = await asBrowser(WEBSITE, { jar: person.jar, body: {} });
      check("the website's own address refuses it too: a start from the app and one from the website count as the same person's", onSite.status === 429 && (await testsOf(person.id)).length === 1, String(onSite.status));
      await aMinuteLater(person.id);
      const fromSite = await asBrowser(WEBSITE, { jar: person.jar, body: {} });
      const sitePass = fromSite.json as { token?: string; serverUrl?: string } | null;
      if (sitePass?.token) secrets.push(sitePass.token);
      const siteSaid = sitePass?.token ? inside(sitePass.token) : {};
      check("a minute later the website's own address hands the same person the same kind of pass, as it always did", fromSite.status === 200 && keys(sitePass) === "serverUrl,token" && sitePass?.serverUrl === pass.serverUrl && JSON.stringify(Object.entries(siteSaid.video ?? {}).filter(([name]) => name !== "room").sort()) === JSON.stringify(Object.entries(said.video ?? {}).filter(([name]) => name !== "room").sort()) && siteSaid.video?.room !== said.video?.room, String(fromSite.status));
      const tooSoonForApp = await start(person.jar);
      check("and the app's start right after the website's is the one that is too soon", refusal(tooSoonForApp) === "not_valid" && (await testsOf(person.id)).length === 2, refusal(tooSoonForApp));
      await aMinuteLater(person.id);
      const third = await start(person.jar);
      const thirdPass = third.json as AppConnectionPass;
      if (third.status === 200 && typeof thirdPass?.token === "string") secrets.push(thirdPass.token);
      check("a minute later the app is handed a pass again, for a new room of its own", third.status === 200 && inside(thirdPass.token).video?.room !== said.video?.room && (await testsOf(person.id)).length === 3, String(third.status));
    }
  } finally {
    await setSwitches({ joiningOff: before.joiningOff }).catch(() => undefined);
    // An account of this run that was made but never noted (its confirmation email did not come, say) is removed too.
    for (const lost of await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.email, `appconnection-${RUN}-%`))) if (!made.includes(lost.id)) made.push(lost.id);
    // Whatever could not be removed is said, counts as a failure of the check, and the rest is still removed.
    const quietly = async (what: Promise<unknown>) =>
      what.catch((error: Error) => {
        failures++;
        say(` FAIL  could not remove something of this run: ${error.message.slice(0, 120)}`);
      });
    // The test rooms are ended at the video service first; a room that cannot be confirmed closed keeps its record (the helper ends it).
    await quietly(removeTestsOf(made));
    await quietly(db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `appconnection-${RUN}-%`)));
    for (const id of made) await quietly(db.delete(schema.user).where(eq(schema.user.id, id)));
    await db.delete(schema.rateLimit);
  }

  check("nothing this script printed holds a password, a sign-in or a pass", secrets.length > 0 && !printed.some((line) => secrets.some((secret) => secret !== "" && line.includes(secret))));
  say("\nNot covered here, because it needs a phone: connecting with the pass, sending the camera's picture, reading the reports, and the answer.");
  say(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
