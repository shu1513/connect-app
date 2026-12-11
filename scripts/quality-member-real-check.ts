/**
 * Testing tool: the real run of the hidden member (plans/77-bad-connection-refund.md, part 1).
 * Two hidden Chromes are a host and a customer on the REAL call screen of the website, in a real
 * room at the video service, and the real program (quality-member/) joins by itself. It checks
 * what scripts/quality-member-check.ts cannot:
 *
 *   - the one line "During the call Connect measures…" stands in the camera check and in what the
 *     phone app is sent, and only while the switch is not "off";
 *   - the program joins a call the app names, and the video service tells our server both grades;
 *   - at the video service the member is hidden, a helper program, and sends nothing;
 *   - neither screen shows a third person, a notice or a chat line, and the video service never
 *     sends either browser the hidden member's name;
 *   - a microphone switched off and on again does not trip the guard ("something kept arriving");
 *   - a host whose connection is made choppy is recorded as poor, the customer never;
 *   - a grade that holds is repeated;
 *   - the switch set to "off" in the middle of a call: the member leaves, the two people stay;
 *     set back to "record only": it joins again;
 *   - when both people leave, the room closes by itself as before;
 *   - a customer who joins with the microphone off still gets a grade;
 *   - after "End call now" the room is closed with the member in it, and is not brought back.
 *
 * The video service cannot reach this computer with its messages, so "X joined" and "X left" are
 * handed to the attendance door by this script, as the video service would have sent them.
 *
 * It moves the hidden member's switch and empties the attempt limits, so it only runs against a
 * database made for checking (a name ending in "_check"), with the app running on that same
 * database and started with QUALITY_MEMBER_SECRET. It needs the video service's keys in
 * .env.local, Go (to build the program), and Google Chrome (CHROME=/path/to/chrome otherwise).
 * It makes two people and two calls and removes them. It takes about five minutes.
 *
 * Usage: DATABASE_URL=…/something_check QUALITY_MEMBER_SECRET=… npx tsx scripts/quality-member-real-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { type ChildProcess, execFileSync, spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { and, asc, desc, eq, inArray, like, sql } from "drizzle-orm";
import { RoomServiceClient } from "livekit-server-sdk";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";
import { APP_NAME } from "../src/lib/home/app-name";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const RUN = randomUUID().slice(0, 8);
const MINUTE = 60_000;
/** The line before a call, word for word as it was decided (docs/legal/bad-connection-refund-proposed-wording.md, point 5). Written out here on purpose: a change of the app's own copy must fail this tool. */
const THE_LINE = `During the call ${APP_NAME} may measure how good each person's connection is. No sound or picture of your call is sent to ${APP_NAME}.`;
const STARTED = Date.now();

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}
const say = (words: string) => console.log(`${((Date.now() - STARTED) / 1000).toFixed(0).padStart(5)} s  ${words}`);
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
/** Asks again every second until the answer is true, for so many seconds. */
async function until(seconds: number, ask: () => Promise<boolean>): Promise<boolean> {
  for (let i = 0; i < seconds; i++) {
    if (await ask()) return true;
    await pause(1000);
  }
  return ask();
}
type Jar = Map<string, string>;

/** One request to the app, the way a browser would send it. Cookies are kept in the jar. */
async function send(path: string, options: { body?: unknown; jar?: Jar } = {}) {
  const headers: Record<string, string> = { origin: BASE };
  if (options.body !== undefined) headers["content-type"] = "application/json";
  if (options.jar?.size) headers.cookie = [...options.jar].map(([k, v]) => `${k}=${v}`).join("; ");
  const response = await fetch(path.startsWith("http") ? path : `${BASE}${path}`, { method: options.body !== undefined ? "POST" : "GET", headers, body: options.body !== undefined ? JSON.stringify(options.body) : undefined, redirect: "manual" });
  for (const cookie of response.headers.getSetCookie()) {
    const [pair] = cookie.split(";");
    const at = pair.indexOf("=");
    options.jar?.set(pair.slice(0, at).trim(), pair.slice(at + 1));
  }
  return response.status;
}

/**
 * One question the way the phone app asks it: its own mark, and its sign-in in its own header. (This tool's usual
 * `fetch` adds a browser's mark, which the app's door rightly refuses.)
 */
function asPhone(path: string, jar: Jar): Promise<{ status: number; json: unknown }> {
  const headers = { [APP_HEADER]: "android 1.0.0", [SIGN_IN_HEADER]: [...jar].map(([k, v]) => `${k}=${v}`).join("; ") };
  return new Promise((resolve, reject) => {
    const request = http.request(new URL(`${BASE}${path}`), { method: "GET", headers }, (response) => {
      const chunks: Buffer[] = [];
      response.on("error", reject);
      response.on("data", (chunk: Buffer) => chunks.push(chunk));
      response.on("end", () => {
        let json: unknown = null;
        try {
          json = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        } catch {
          // not JSON
        }
        resolve({ status: response.statusCode ?? 0, json });
      });
    });
    request.on("error", reject);
    request.setTimeout(60_000, () => request.destroy(new Error(`no answer from ${path} within a minute`)));
    request.end();
  });
}

/**
 * A hidden Chrome of its own, with an empty profile, a pretend camera and a pretend microphone,
 * steered over its debugging port. Everything the video service says to it on its signal line
 * is kept, to look for the hidden member's name in it.
 */
async function startChrome(name: string) {
  const port = 9300 + Math.floor(Math.random() * 600);
  const profile = mkdtempSync(join(tmpdir(), `quality-member-real-${name}-`));
  const flags = ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "--no-first-run", "--lang=en-US", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--autoplay-policy=no-user-gesture-required", "about:blank"];
  const chrome = spawn(CHROME, flags, { stdio: "ignore" });
  let target: { webSocketDebuggerUrl: string } | null = null;
  for (let i = 0; i < 50 && !target; i++) {
    target = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" }).then((reply) => reply.json() as Promise<{ webSocketDebuggerUrl: string }>).catch(() => null);
    if (!target) await pause(200);
  }
  /** A Chrome that could not be reached is stopped and its profile removed before this gives up. */
  const giveUp = (why: string): never => {
    chrome.kill();
    rmSync(profile, { recursive: true, force: true });
    throw new Error(why);
  };
  if (!target) return giveUp(`Chrome did not start (${CHROME}).`);
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = reject;
  }).catch(() => giveUp("The hidden Chrome could not be steered."));
  let sent = 0;
  const waiting = new Map<number, (value: Record<string, unknown>) => void>();
  const heard: string[] = [];
  socket.onmessage = (event) => {
    const message = JSON.parse(String(event.data)) as { id?: number; method?: string; result?: Record<string, unknown>; params?: { response?: { payloadData?: string } } };
    if (message.id !== undefined) waiting.get(message.id)?.(message.result ?? {});
    else if (message.method === "Network.webSocketFrameReceived" && message.params?.response?.payloadData) heard.push(message.params.response.payloadData);
  };
  const chromeDo = (method: string, params: Record<string, unknown> = {}) =>
    new Promise<Record<string, unknown>>((resolve, reject) => {
      const id = ++sent;
      // A Chrome that has gone answers nothing. Then this gives up, so the tool ends and removes what it made.
      const givenUp = setTimeout(() => {
        waiting.delete(id);
        reject(new Error(`Chrome did not answer "${method}" within 20 seconds.`));
      }, 20_000);
      waiting.set(id, (value) => {
        clearTimeout(givenUp);
        waiting.delete(id);
        resolve(value);
      });
      socket.send(JSON.stringify({ id, method, params }));
    });
  const inPage = async <T>(expression: string) => ((await chromeDo("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result as { value: T } | undefined)?.value as T;
  await chromeDo("Page.enable");
  await chromeDo("Network.enable");
  await chromeDo("Emulation.setDeviceMetricsOverride", { width: 1200, height: 900, deviceScaleFactor: 1, mobile: false });
  return {
    profile,
    heard,
    chromeDo,
    inPage,
    count: (selector: string) => inPage<number>(`document.querySelectorAll(${JSON.stringify(selector)}).length`),
    tap: (selector: string) => inPage(`document.querySelector(${JSON.stringify(selector)}).click()`),
    /** Holds this Chrome still, or lets it go on: every process of it. */
    hold: (still: boolean) => void spawn("pkill", [still ? "-STOP" : "-CONT", "-f", profile], { stdio: "ignore" }),
    stop: () => {
      spawn("pkill", ["-CONT", "-f", profile], { stdio: "ignore" });
      chrome.kill();
    },
  };
}
type Chrome = Awaited<ReturnType<typeof startChrome>>;

async function main() {
  requireLocalDatabase();
  const secret = process.env.QUALITY_MEMBER_SECRET ?? "";
  if (secret.length < 32) throw new Error("Set QUALITY_MEMBER_SECRET (32 characters or more) for the app and for this script, to the same value.");
  const { db, schema } = await import("../src/db");
  const [{ name: database }] = (await db.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
  if (!database.endsWith("_check")) throw new Error(`This script moves the hidden member's switch, so it only runs against a database made for checking (a name ending in "_check"), not "${database}".`);
  if ((await send("/login").catch(() => 0)) !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);
  if ((await fetch(`${BASE}/api/quality-member/calls`, { headers: { authorization: `Bearer ${secret}` } })).status !== 200) throw new Error(`The app at ${BASE} does not take this QUALITY_MEMBER_SECRET. Start it with the same value.`);

  const { saveAttendance } = await import("../src/lib/attendance/save");
  const { removeTestsOf } = await import("../src/lib/connection/tests");
  const { QUALITY_MEMBER_IDENTITY, VIDEO_PROVIDER, videoServerUrl } = await import("../src/lib/video/livekit");
  const { qualityMemberSwitch, setQualityMember } = await import("../src/lib/quality-member/switch");

  // The video service, asked directly: who is in a room, as the service itself sees it.
  const service = new RoomServiceClient(videoServerUrl().replace(/^ws/, "http"), process.env.LIVEKIT_API_KEY, process.env.LIVEKIT_API_SECRET);
  const roomNow = async (roomName: string) => {
    const rooms = await service.listRooms([roomName]);
    if (rooms.length === 0) return null;
    const members = await service.listParticipants(roomName).catch(() => []);
    return members.map((one) => ({ identity: one.identity, hidden: Boolean(one.permission?.hidden), helper: one.permission?.agent === true || Number(one.kind) === 4, streams: one.tracks.length }));
  };
  const memberIn = async (roomName: string) => (await roomNow(roomName))?.some((one) => one.identity === QUALITY_MEMBER_IDENTITY) ?? false;

  const before = await qualityMemberSwitch();
  const made: string[] = [];
  const chromes: Chrome[] = [];
  const built = mkdtempSync(join(tmpdir(), "quality-member-real-program-"));
  let program: ChildProcess | null = null;
  const programSaid: string[] = [];

  try {
    await db.delete(schema.rateLimit);
    /** Someone signs up the way the form does, and opens the link in the confirmation email. */
    const signUp = async (first: string) => {
      const who = { name: `${first} Real ${RUN}`, email: `qmreal-${RUN}-${first.toLowerCase()}@example.test`, jar: new Map() as Jar, id: "" };
      await send("/api/auth/sign-up/email", { body: { name: who.name, email: who.email, password: randomBytes(12).toString("base64url"), callbackURL: "/welcome" } });
      let link = "";
      for (let i = 0; i < 25 && !link; i++) {
        const found = await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, who.email), like(schema.emailOutbox.subject, "%Confirm your email%"))).orderBy(desc(schema.emailOutbox.createdAt));
        link = found[0]?.body.match(/https?:\/\/\S+/)?.[0] ?? "";
        if (!link) await pause(200);
      }
      if (!link) throw new Error(`No confirmation email for ${who.email}`);
      await send(link, { jar: who.jar });
      who.id = (await db.select().from(schema.user).where(eq(schema.user.email, who.email)))[0].id;
      made.push(who.id);
      const now = new Date();
      await db.update(schema.user).set({ adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: "America/New_York" }).where(eq(schema.user.id, who.id));
      return who;
    };
    const tom = await signUp("Tom");
    const maria = await signUp("Maria");

    /** A free call between Tom (the host) and Maria that began a minute ago. */
    const newCall = async () => {
      const startsAt = new Date(Math.floor((Date.now() - MINUTE) / 1000) * 1000);
      const [call] = await db.insert(schema.calls).values({ hostId: tom.id, customerId: maria.id, startsAt, endsAt: new Date(startsAt.getTime() + 15 * MINUTE), roomName: `qmreal-${RUN}-${randomUUID()}`, pricePer15Cents: 0 }).returning();
      return call;
    };
    type Call = Awaited<ReturnType<typeof newCall>>;
    let eventNumber = 0;
    const videoMessage = (call: Call, type: string, identity: string, sessionId: string) =>
      saveAttendance({ provider: VIDEO_PROVIDER, id: `qmreal-${RUN}-${++eventNumber}`, type, roomName: call.roomName, roomSessionId: "RM_real", participantIdentity: identity, participantSessionId: sessionId, time: new Date() }, "{}");
    const linesOf = (call: Call) => db.select().from(schema.qualityMemberGrades).where(eq(schema.qualityMemberGrades.callId, call.id)).orderBy(asc(schema.qualityMemberGrades.seenAt), asc(schema.qualityMemberGrades.id));
    const faultsOf = async (call: Call) => (await db.select().from(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `quality-member-fault:${call.id}:%`))).length;
    const programSaidOf = (call: Call, words: string) => programSaid.filter((line) => line.includes(`call ${call.id}: ${words}`)).length;

    // Each Chrome is written down as soon as it runs, so that it is stopped whatever happens next.
    const tomChrome = await startChrome("host");
    chromes.push(tomChrome);
    const mariaChrome = await startChrome("customer");
    chromes.push(mariaChrome);
    for (const [who, chrome] of [[tom, tomChrome], [maria, mariaChrome]] as const) for (const [name, value] of who.jar) await chrome.chromeDo("Network.setCookie", { name, value, url: BASE });

    /** One person opens the call's page and stands in the camera and microphone check. */
    const toLobby = async (who: typeof tom, chrome: Chrome, call: Call) => {
      await chrome.chromeDo("Page.navigate", { url: `${BASE}/calls/${call.id}` });
      if (!(await until(40, async () => (await chrome.count(".lk-prejoin .lk-join-button")) > 0))) throw new Error(`${who.name}: the camera and microphone check never appeared.`);
    };
    /** The quiet line about the connection being measured, as the camera check really draws it; "" when it is not there or not drawn. */
    const lineIn = (chrome: Chrome) => chrome.inPage<string>(`(() => { const line = document.querySelector("[data-connection-line]"); return line && line.getClientRects().length > 0 ? line.innerText : ""; })()`);
    /** The same line in what the phone app is sent for the call's page: whether the answer has a place for it at all, and what stands there. */
    const lineForPhone = async (who: typeof tom, call: Call): Promise<{ there: boolean; note: unknown }> => {
      const reply = await asPhone(`/api/app/calls/${call.id}`, who.jar);
      const room = (reply.json as { room?: Record<string, unknown> | null } | null)?.room;
      if (reply.status !== 200 || !room) throw new Error(`The phone's answer for the call's page has no room (${reply.status}).`);
      return { there: "note" in room, note: room.note };
    };
    /** One person opens the call's page, passes the camera and microphone check, and is in the call. */
    const enter = async (who: typeof tom, chrome: Chrome, call: Call, micOff = false) => {
      await toLobby(who, chrome, call);
      if (micOff) {
        await chrome.tap('.lk-prejoin button[data-lk-source="microphone"]');
        await pause(500);
      }
      await chrome.tap(".lk-prejoin .lk-join-button");
      if (!(await until(40, async () => (await chrome.count(".lk-video-conference")) > 0))) throw new Error(`${who.name}: the call never opened.`);
      const sessionId = `PA_${randomBytes(4).toString("hex")}`;
      await videoMessage(call, "participant_joined", who.id, sessionId);
      return sessionId;
    };
    const leave = async (who: typeof tom, chrome: Chrome, call: Call, sessionId: string) => {
      await chrome.chromeDo("Page.navigate", { url: "about:blank" });
      await videoMessage(call, "participant_left", who.id, sessionId);
    };
    const screenOf = (chrome: Chrome) =>
      chrome.inPage<{ tiles: number; names: string[]; text: string; chat: string; toasts: number }>(`(() => {
        const tiles = [...document.querySelectorAll(".lk-participant-tile")];
        return {
          tiles: tiles.length,
          names: tiles.map((tile) => tile.querySelector(".lk-participant-name")?.textContent ?? ""),
          text: document.body.innerText,
          chat: document.querySelector(".lk-chat-messages")?.textContent ?? "",
          toasts: document.querySelectorAll(".lk-toast").length,
        };
      })()`);
    const sawNoThird = async (who: string, chrome: Chrome) => {
      const screen = await screenOf(chrome);
      check(`${who}'s screen shows two people: themselves and the other`, screen.tiles === 2, `${screen.tiles}: ${screen.names.join(" / ")}`);
      check(`${who}'s screen names no third person anywhere, and shows no notice or chat line`, !/quality|member|agent/i.test(screen.names.join(" ")) && !/quality-member|connect:quality/i.test(screen.text) && screen.chat === "" && screen.toasts === 0);
      const named = chrome.heard.filter((frame) => frame.includes(QUALITY_MEMBER_IDENTITY) || Buffer.from(frame, "base64").toString("latin1").includes(QUALITY_MEMBER_IDENTITY)).length;
      check(`the video service never sent ${who}'s browser the hidden member's name (${chrome.heard.length} messages read)`, named === 0 && chrome.heard.length > 0, String(named));
    };

    // ----------------------------------------------------------------------
    console.log("\n0. The line before a call, and only while the switch is not \"off\"");
    await setQualityMember("off");
    const first = await newCall();
    await toLobby(tom, tomChrome, first);
    check("with the switch \"off\" the camera check says nothing about the connection being measured", (await lineIn(tomChrome)) === "");
    check("and the phone app is sent no such line: the answer has no place for it at all", !(await lineForPhone(maria, first)).there);

    // The program itself, built from quality-member/ and told only the app's address and its secret.
    execFileSync("go", ["build", "-o", join(built, "quality-member"), "."], { cwd: "quality-member", stdio: "inherit" });
    await setQualityMember("record");
    await toLobby(tom, tomChrome, first);
    check("on \"record only\" the camera check shows the line, word for word", (await lineIn(tomChrome)) === THE_LINE, await lineIn(tomChrome));
    check("and the phone app is sent the same line with the call's page, for the host and for the customer", (await lineForPhone(maria, first)).note === THE_LINE && (await lineForPhone(tom, first)).note === THE_LINE, JSON.stringify((await lineForPhone(maria, first)).note));
    // (It is handed none of this script's other settings: no key of the video service and no database address.)
    const settings: NodeJS.ProcessEnv = { NODE_ENV: process.env.NODE_ENV, PATH: process.env.PATH, HOME: process.env.HOME, CONNECT_APP_URL: BASE, QUALITY_MEMBER_SECRET: secret };
    const started = spawn(join(built, "quality-member"), [], { env: settings, stdio: ["ignore", "pipe", "pipe"] });
    program = started;
    for (const stream of [started.stdout, started.stderr]) stream.on("data", (chunk) => programSaid.push(...String(chunk).split("\n").filter(Boolean)));

    // ----------------------------------------------------------------------
    console.log("\n1. An ordinary call: the hidden member joins by itself, and nobody sees it");
    const tomSession = await enter(tom, tomChrome, first);
    const mariaSession = await enter(maria, mariaChrome, first);
    say("both people are in the call");
    const bothGraded = async (call: Call) => {
      const lines = await linesOf(call);
      return lines.some((line) => line.about === "host") && lines.some((line) => line.about === "customer");
    };
    check("the video service told our server a grade for the host and one for the customer", await until(40, () => bothGraded(first)), (await linesOf(first)).map((line) => `${line.about}:${line.grade}`).join(" "));
    check("the program joined the call by itself, once", programSaidOf(first, "joined") === 1);
    const members = (await roomNow(first.roomName)) ?? [];
    const hidden = members.find((one) => one.identity === QUALITY_MEMBER_IDENTITY);
    check("at the video service the member is in the room, marked hidden, a helper program, sending nothing", Boolean(hidden) && hidden?.hidden === true && hidden.helper && hidden.streams === 0, JSON.stringify(hidden));
    check("and the room holds the two people and nobody else", members.length === 3 && members.some((one) => one.identity === tom.id) && members.some((one) => one.identity === maria.id));
    await sawNoThird("the host", tomChrome);
    await sawNoThird("the customer", mariaChrome);

    console.log("\n2. A microphone switched off and on again does not trip the guard");
    await tomChrome.tap('.lk-control-bar button[data-lk-source="microphone"]');
    await pause(15_000);
    await tomChrome.tap('.lk-control-bar button[data-lk-source="microphone"]');
    await pause(15_000);
    check("no sign-up was given up, and the founder was told of no fault", programSaidOf(first, "something kept arriving") === 0 && (await faultsOf(first)) === 0);
    check("a grade that holds was repeated", (await linesOf(first)).filter((line) => line.about === "customer").length >= 2);

    console.log("\n3. The host's connection is made choppy for 40 seconds (his browser is held still 0.6 s of every second)");
    for (const stop = Date.now() + 40_000; Date.now() < stop; ) {
      tomChrome.hold(true);
      await pause(600);
      tomChrome.hold(false);
      await pause(400);
    }
    const bad = (grade: string) => grade === "poor" || grade === "lost";
    check("the host's connection was recorded as poor or lost", await until(25, async () => (await linesOf(first)).some((line) => line.about === "host" && bad(line.grade))), (await linesOf(first)).filter((line) => line.about === "host").map((line) => `${line.grade} ${line.score?.toFixed(1)}`).join(", "));
    check("the customer's connection was never recorded as poor or lost", !(await linesOf(first)).some((line) => line.about === "customer" && bad(line.grade)));
    check("still no sign-up was given up", programSaidOf(first, "something kept arriving") === 0 && (await faultsOf(first)) === 0);

    console.log("\n4. The founder sets the switch to \"off\" in the middle of the call, and back");
    await setQualityMember("off");
    check("within 20 seconds the hidden member has left the room", await until(20, async () => !(await memberIn(first.roomName))));
    const kept = (await linesOf(first)).length;
    await pause(8000);
    check("no more grades are saved after that", (await linesOf(first)).length === kept);
    check("the two people are still in the call, each with two tiles", (await roomNow(first.roomName))?.length === 2 && (await screenOf(tomChrome)).tiles === 2 && (await screenOf(mariaChrome)).tiles === 2);
    await setQualityMember("record");
    const backAt = Date.now();
    const rejoined = await until(40, async () => (await memberIn(first.roomName)) && (await linesOf(first)).length > kept);
    // What arrived after it came back, and how many seconds after the switch: the first thing to read when this fails.
    const after = (await linesOf(first)).slice(kept).map((line) => `${line.about} ${line.grade} +${Math.round((line.seenAt.getTime() - backAt) / 1000)}s`);
    check("back on \"record only\", the hidden member joins the same call again", rejoined, `in the room: ${await memberIn(first.roomName)}; ${after.join(", ") || "no grade yet"}`);
    await sawNoThird("the host", tomChrome);

    console.log("\n5. Both people leave: the room closes by itself, as before");
    await leave(tom, tomChrome, first, tomSession);
    await leave(maria, mariaChrome, first, mariaSession);
    check("the program leaves, because the app no longer names the call", await until(20, async () => programSaidOf(first, "left") === 2));
    const leftAt = Date.now();
    check("the room is gone at the video service within two minutes", await until(120, async () => (await roomNow(first.roomName)) === null), `${Math.round((Date.now() - leftAt) / 1000)} s`);
    await pause(10_000);
    const cameBack = await roomNow(first.roomName);
    check("and it stays gone: the hidden member did not bring it back", cameBack === null && programSaidOf(first, "joined") === 2, `room: ${cameBack === null ? "gone" : cameBack.map((one) => one.identity).join(" ")}; the program joined ${programSaidOf(first, "joined")} times`);

    console.log("\n6. A customer who joins with the microphone off, and \"End call now\"");
    const second = await newCall();
    await enter(tom, tomChrome, second);
    await enter(maria, mariaChrome, second, true);
    check("the customer sends one stream only, her picture", await until(10, async () => (await roomNow(second.roomName))?.find((one) => one.identity === maria.id)?.streams === 1));
    check("both people still get a grade", await until(40, () => bothGraded(second)), (await linesOf(second)).map((line) => `${line.about}:${line.grade}`).join(" "));
    await sawNoThird("the customer", mariaChrome);
    const pressed = await tomChrome.inPage<number>(`fetch("/api/calls/${second.id}/end-now", { method: "POST" }).then((reply) => reply.status)`);
    check("the host presses \"End call now\", and the app takes it", pressed === 200, String(pressed));
    check("the room is closed with the hidden member in it, and written down as closed", await until(30, async () => (await db.select().from(schema.calls).where(eq(schema.calls.id, second.id)))[0].closedAt !== null));
    check("the program left", await until(20, async () => programSaidOf(second, "left") === 1));
    await pause(25_000);
    check("25 seconds later the room is still gone, and the program did not join it again", (await roomNow(second.roomName)) === null && programSaidOf(second, "joined") === 1);
    check("in the whole run no sign-up was given up", !programSaid.some((line) => line.includes("something kept arriving")) && (await faultsOf(second)) === 0);
  } catch (error) {
    failures++;
    console.error(error);
  } finally {
    // Whatever happened: the program and the Chromes are stopped, the switch goes back, and everything this run made is removed.
    program?.kill();
    for (const chrome of chromes) chrome.stop();
    await setQualityMember(before);
    const calls = (await db.select({ id: schema.calls.id, roomName: schema.calls.roomName }).from(schema.calls).where(like(schema.calls.roomName, `qmreal-${RUN}-%`)));
    for (const call of calls) await service.deleteRoom(call.roomName).catch(() => {});
    const ids = calls.map((one) => one.id);
    if (ids.length > 0) {
      await db.delete(schema.qualityMemberGrades).where(inArray(schema.qualityMemberGrades.callId, ids));
      await db.delete(schema.qualityNotes).where(inArray(schema.qualityNotes.callId, ids));
      await db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, ids));
      for (const id of ids) await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.dedupeKey, `quality-member-fault:${id}:%`));
      await db.delete(schema.calls).where(inArray(schema.calls.id, ids));
    }
    await db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `qmreal-${RUN}-%`));
    if (made.length > 0) {
      // (The call's page ran its connection test for each of the two.)
      await removeTestsOf(made);
      await db.delete(schema.user).where(inArray(schema.user.id, made));
    }
    await db.delete(schema.rateLimit);
    await pause(500);
    for (const chrome of chromes) rmSync(chrome.profile, { recursive: true, force: true });
    rmSync(built, { recursive: true, force: true });
  }

  // When something failed, what the program wrote is the first thing to read.
  if (failures > 0) console.log("\nWhat the program said:\n" + programSaid.join("\n"));
  console.log("\nNot covered here: the two phone apps' call screens (docs/module-record.md says how that is checked).");
  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
