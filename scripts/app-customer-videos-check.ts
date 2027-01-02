/**
 * Testing tool: a customer's newest videos for the host he books, from the phone app
 * (plans/166-a-customers-videos-for-his-host.md, part 2): his slide "Show my newest videos to hosts I book" on the
 * photo screen (a host's on her accounts screen), the address a press is sent to, and the row a host is sent, with
 * its pictures inside the answer. It asks the app running on this computer the way the phone app does.
 *
 * YouTube is not asked. Over the app's address only what is decided before YouTube would be asked is tried (an
 * empty row, a refusal); the row with videos in it is put together here, by the function the address calls, with
 * YouTube and the pictures pretended. Who is shown a row at all is the website's rule, checked by
 * scripts/customer-videos-check.ts.
 *
 * It empties the table of attempt limits as it goes, so it only runs against a database made for checking (its
 * name must end in "_check"). It removes what it made.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/app-customer-videos-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import http from "node:http";
import { and, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { APP_ORIGIN } from "../src/lib/auth-rules";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import type { AppAccount, AppAccountDone, AppCustomerVideos, AppHosting, AppStart, Refusal } from "../src/lib/app-door/types";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const RUN = randomUUID().slice(0, 8);

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  const shown = typeof detail === "string" ? detail : (JSON.stringify(detail) ?? "");
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${!ok && shown ? `  (${shown.slice(0, 400)})` : ""}`);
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
type Person = { id: string; name: string; email: string; jar: Jar };
/** Everything the door answered in this run, a refusal too, with who asked: read at the end for what the apps must not have. */
const answered: Array<{ path: string; who: string | null; text: string }> = [];
/** A request the way the phone app sends it: to the door with its sign-in in the app's own header, to the login tool as the kit does. */
async function asApp(path: string, options: { body?: unknown; who?: Person | null } = {}): Promise<Reply> {
  const jar = options.who?.jar;
  const kept = jar?.size ? asCookie(jar) : null;
  const headers: Record<string, string> = { [APP_HEADER]: "android 1.0.0" };
  if (path.startsWith("/api/app/")) {
    if (kept) headers[SIGN_IN_HEADER] = kept;
  } else {
    headers["expo-origin"] = APP_ORIGIN;
    if (kept) headers.cookie = kept;
  }
  const reply = await plain(path, { body: options.body, jar, headers });
  if (path.startsWith("/api/app/") && path !== "/api/app/start") answered.push({ path, who: options.who?.id ?? null, text: reply.text });
  return reply;
}
/** A request the way a browser on our own site sends it. */
function asBrowser(path: string, options: { body?: unknown; jar?: Jar } = {}): Promise<Reply> {
  const headers: Record<string, string> = { origin: BASE, "sec-fetch-site": "same-origin", "sec-fetch-mode": "cors", "sec-fetch-dest": "empty" };
  if (options.jar?.size) headers.cookie = asCookie(options.jar);
  return plain(path, { ...options, headers });
}
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const refusal = (reply: Reply) => (reply.json as Refusal | null)?.error?.code ?? `no code, status ${reply.status}`;

const DAY = 24 * 3_600_000;

async function main() {
  requireLocalDatabase();
  const { db, schema } = await import("../src/db");
  const [{ name: database }] = (await db.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
  if (!database.endsWith("_check")) throw new Error(`This script empties the attempt limits, so it only runs against a database made for checking (a name ending in "_check"), not "${database}".`);
  const up = await asBrowser("/login").catch(() => null);
  if (!up || up.status !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);
  await db.delete(schema.rateLimit);
  const { setSwitches } = await import("../src/lib/safety/switches");
  // The app's own readers of these answers: what the server sends must be what the app takes.
  const { isHosting } = await import("../mobile/src/lib/hosting-rules");
  const { isAccount } = await import("../mobile/src/lib/account-rules");
  const { isCustomerVideos, rowAddress, slideAddress, slideBody } = await import("../mobile/src/lib/customer-videos-rules");
  const { appCustomerVideos } = await import("../src/lib/app-door/customer-videos");
  const { markFor } = await import("../src/lib/app-door/mark");
  const { forgetLists } = await import("../src/lib/customer-videos/list");
  const { CUSTOMER_VIDEOS_WORDS } = await import("../src/lib/home/customer-videos");
  const { confirmSocialByLogin } = await import("../src/lib/profiles/profiles");
  type Reader = import("../src/lib/posts/youtube").YouTubeReader;

  // Is the app at BASE really working on this same database? A switch is turned here, the app is asked whether it
  // sees it, and the row is put back. Nobody is signed up before this has passed.
  const [rowBefore] = await db.select().from(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));
  {
    let sees = false;
    try {
      await setSwitches({ appOldestVersion: "9000.0.0" });
      const high = await asApp("/api/app/start");
      await setSwitches({ appOldestVersion: "" });
      const none = await asApp("/api/app/start");
      sees = high.status === 200 && none.status === 200 && (high.json as AppStart | null)?.updateNeeded === true && (none.json as AppStart | null)?.updateNeeded === false;
    } finally {
      if (!rowBefore) await db.delete(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));
      else await db.insert(schema.siteSwitches).values(rowBefore).onConflictDoUpdate({ target: schema.siteSwitches.id, set: rowBefore });
    }
    if (!sees) throw new Error(`The app at ${BASE} does not see changes made in the database "${database}". It is running against another database; nothing was changed there.`);
  }

  const now = new Date();
  const made: string[] = [];
  /** Signs up the app's way, confirms the email in a browser, finishes "18 and terms" (pretended), and signs in the app's way. */
  async function newPerson(name: string): Promise<Person> {
    await db.delete(schema.rateLimit);
    const person = { name: `Appvid ${name} ${RUN}`, email: `appvid-${RUN}-${name}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() as Jar };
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
    const signIn = await asApp("/api/auth/sign-in/email", { body: { email: person.email, password: person.password }, who: { id: row.id, name: person.name, email: person.email, jar: person.jar } });
    if (signIn.status !== 200) throw new Error(`Could not sign in ${person.email} the app's way: ${signIn.status}`);
    return { id: row.id, name: person.name, email: person.email, jar: person.jar };
  }

  /** A channel's lasting number and a video's number of the right shape, this run's own. */
  const channelOf = (letter: string) => `UC${(RUN + letter.repeat(22)).slice(0, 22)}`;
  const videoOf = (n: number) => `${RUN}a${String(n).padStart(2, "0")}`;
  const MINUTE = 60_000;
  const callIds: string[] = [];

  try {
    const maya = await newPerson("maya");
    const sam = await newPerson("sam");
    const petra = await newPerson("petra");
    // Hosts with a real price: no call is ever free (the founder).
    for (const [host, name] of [[maya, "maya"], [petra, "petra"]] as const) await db.insert(schema.hostProfiles).values({ userId: host.id, handle: `av${RUN}${name}`, handleKey: `av${RUN}${name}`, displayName: `${name} Appvid`, pricePer15Cents: 2000, status: "approved", usConfirmedAt: now });
    /** A call of 30 minutes between Maya and Sam with the request it came from; one that is over was joined by both. */
    const callOf = async (from: number) => {
      const startsAt = new Date(Math.floor((now.getTime() + from) / 1000) * 1000);
      const endsAt = new Date(startsAt.getTime() + 30 * MINUTE);
      const [row] = await db.insert(schema.calls).values({ hostId: maya.id, customerId: sam.id, startsAt, endsAt, roomName: `appvid-${randomUUID()}`, pricePer15Cents: 2000 }).returning();
      callIds.push(row.id);
      await db.insert(schema.bookings).values({ hostId: maya.id, customerId: sam.id, startsAt, endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 2000, totalCents: 4000, freeCancelMinutes: 0, note: "", stage: "accepted", requestKey: randomUUID(), requestedAt: now, decidedAt: now, callId: row.id });
      if (from < 0) await db.insert(schema.attendanceEvents).values([maya.id, sam.id].map((id) => ({ provider: "appvid", providerEventId: randomUUID(), callId: row.id, type: "participant_joined", participantIdentity: id, providerTime: startsAt, payload: "{}" })));
      return row;
    };
    await callOf(-2 * DAY);
    const coming = await callOf(2 * DAY);
    const CHANNEL = channelOf("s");
    await confirmSocialByLogin({ userId: sam.id, network: "youtube", accountId: CHANNEL, username: `samvlogs${RUN}` });
    await confirmSocialByLogin({ userId: sam.id, network: "tiktok", accountId: `tt-${RUN}`, username: `samtok${RUN}` });
    const lineOf = async (userId: string, network: string) => (await db.select().from(schema.socialAccounts).where(and(eq(schema.socialAccounts.userId, userId), eq(schema.socialAccounts.network, network))))[0];
    const channelLine = await lineOf(sam.id, "youtube");
    const account = async (who: Person) => (await asApp("/api/app/account", { who })).json as AppAccount | null;
    const slideOf = async (who: Person, id: string) => (await account(who))?.photo.own?.accounts?.find((one) => one.id === id)?.hostVideos ?? null;
    const press = (who: Person | null, id: string, body: unknown) => asApp(slideAddress(id), { who, body });
    const row = async (who: Person | null, ask: string) => asApp(`/api/app/customer-videos${ask}`, { who });
    const EMPTY = '{"title":"","videos":[]}';

    const { POST_WORDS, slideWords } = await import("../src/lib/posts/words");
    await setSwitches({ postsNetworks: ["youtube"] });
    console.log("\n1. His slide on the photo screen");
    const before = await account(sam);
    check("the app takes his Account answer, with the slide in it", isAccount(before));
    const listed = before?.photo.own?.accounts ?? [];
    const shown = listed.find((one) => one.id === channelLine.id)?.hostVideos;
    // One slide, on from the moment the channel is linked (the founder, 1 January 2027; plans/205-one-videos-slide.md).
    check('beside his YouTube channel: "Show my YouTube videos", on from the moment he linked it, the one line that says who sees them, and the channel it stands for', shown?.label === "Show my YouTube videos" && shown.label === POST_WORDS.slide("YouTube") && shown.on === true && shown.channel === CHANNEL && JSON.stringify(shown.words) === JSON.stringify([POST_WORDS.slideOnBooked("YouTube")]) && shown.failing === null, shown);
    check("his TikTok account has none", listed.length === 2 && listed.filter((one) => one.hostVideos).length === 1, listed.map((one) => one.name));

    console.log("\n2. A press");
    const firstOff = await press(sam, channelLine.id, slideBody({ channel: CHANNEL }, false));
    const offSlide = await slideOf(sam, channelLine.id);
    check("he switches it off: done, nothing is said, and the screen shows it off with no line under it", firstOff.status === 200 && (firstOff.json as AppAccountDone | null)?.said === "" && offSlide?.on === false && offSlide.words?.length === 0 && (await lineOf(sam.id, "youtube")).hostVideosFor === null, firstOff.text);
    const on = await press(sam, channelLine.id, slideBody({ channel: CHANNEL }, true));
    check("he switches it on: done, and nothing is said", on.status === 200 && (on.json as AppAccountDone | null)?.said === "", on.text);
    check("the screen now shows it on, and the yes is kept for this channel", (await slideOf(sam, channelLine.id))?.on === true && (await lineOf(sam.id, "youtube")).hostVideosFor === CHANNEL);
    const off = await press(sam, channelLine.id, slideBody({ channel: CHANNEL }, false));
    check("off again", off.status === 200 && (await slideOf(sam, channelLine.id))?.on === false && (await lineOf(sam.id, "youtube")).hostVideosFor === null);
    await press(sam, channelLine.id, slideBody({ channel: channelOf("x") }, true));
    check("a press for another channel than the one linked switches nothing on", (await slideOf(sam, channelLine.id))?.on === false);
    await press(maya, channelLine.id, slideBody({ channel: CHANNEL }, true));
    check("somebody else's press on his account switches nothing on", (await lineOf(sam.id, "youtube")).hostVideosFor === null);
    check("nobody who is not signed in can press", refusal(await press(null, channelLine.id, slideBody({ channel: CHANNEL }, true))) === "not_signed_in");
    const strange = await Promise.all([press(sam, channelLine.id, {}), press(sam, channelLine.id, { on: "yes", channel: CHANNEL }), press(sam, channelLine.id, { on: true }), press(sam, "nope", slideBody({ channel: CHANNEL }, true))]);
    check("a press that is not whole is refused, and switches nothing on", strange.every((one) => refusal(one) === "not_valid") && (await lineOf(sam.id, "youtube")).hostVideosFor === null, strange.map((one) => one.status).join(" "));
    await press(sam, channelLine.id, slideBody({ channel: CHANNEL }, true));
    const onBeforePause = (await lineOf(sam.id, "youtube")).hostVideosFor === CHANNEL;
    await db.update(schema.user).set({ pausedAt: now }).where(eq(schema.user.id, sam.id));
    const pausedOff = await press(sam, channelLine.id, slideBody({ channel: CHANNEL }, false));
    check("a paused account's press still goes through, so it can switch off what was on", onBeforePause && pausedOff.status === 200 && (await lineOf(sam.id, "youtube")).hostVideosFor === null, `${onBeforePause} ${pausedOff.status}`);
    await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, sam.id));

    console.log("\n3. A host's own slide, on her accounts screen");
    await confirmSocialByLogin({ userId: maya.id, network: "youtube", accountId: channelOf("m"), username: `mayatalks${RUN}` });
    const mayasLine = await lineOf(maya.id, "youtube");
    const hosting = (await asApp("/api/app/hosting", { who: maya })).json as AppHosting | null;
    const hers = hosting?.accounts?.list.find((one) => one.id === mayasLine.id)?.hostVideos;
    const mayasEntry = hosting?.accounts?.list.find((one) => one.id === mayasLine.id);
    const sourceOf = async (userId: string) => (await db.select().from(schema.postSources).where(eq(schema.postSources.userId, userId)))[0];
    check("the app takes her Hosting answer, with ONE slide beside her channel, on: a line for her page and a line for the hosts she books", isHosting(hosting) && hers?.label === "Show my YouTube videos" && hers.on === true && hers.channel === channelOf("m") && JSON.stringify(hers.words) === JSON.stringify([POST_WORDS.slideOn("YouTube"), POST_WORDS.slideOnBooked("YouTube")]) && mayasEntry?.videos === null && (await sourceOf(maya.id))?.isOn === true, hers);
    check("her photo screen lists no accounts, so no second slide", ((await account(maya))?.photo.own?.accounts ?? []).length === 0);
    const hersOff = await press(maya, mayasLine.id, slideBody({ channel: channelOf("m") }, false));
    const afterOff = (await asApp("/api/app/hosting", { who: maya })).json as AppHosting | null;
    check("her press goes to the same address and moves both: her posts stop, the hosts she books are shown nothing, and she is told what became of her posts", hersOff.status === 200 && (hersOff.json as AppAccountDone | null)?.said === slideWords("off", "YouTube", mayasLine.nameKey) && (await sourceOf(maya.id))?.isOn === false && (await lineOf(maya.id, "youtube")).hostVideosFor === null && afterOff?.accounts?.list.find((one) => one.id === mayasLine.id)?.hostVideos?.on === false, hersOff.text);
    const hersOn = await press(maya, mayasLine.id, slideBody({ channel: channelOf("m") }, true));
    const after = (await asApp("/api/app/hosting", { who: maya })).json as AppHosting | null;
    check("on again: both, and her screen shows it on", (hersOn.json as AppAccountDone | null)?.said === slideWords("on", "YouTube", mayasLine.nameKey) && (await sourceOf(maya.id))?.isOn === true && (await lineOf(maya.id, "youtube")).hostVideosFor === channelOf("m") && after?.accounts?.list.find((one) => one.id === mayasLine.id)?.hostVideos?.on === true, hersOn.text);

    const oldOff = await asApp(`/api/app/hosting/accounts/${mayasLine.id}/videos-off`, { who: maya, body: {} });
    check('an app from before the one slide presses its older "off": both are off then too', oldOff.status === 200 && (await sourceOf(maya.id))?.isOn === false && (await lineOf(maya.id, "youtube")).hostVideosFor === null, oldOff.text);
    await press(maya, mayasLine.id, slideBody({ channel: channelOf("m") }, true));

    console.log("\n4. The row a host is sent (YouTube and the pictures pretended)");
    await press(sam, channelLine.id, slideBody({ channel: CHANNEL }, true));
    const reader: Reader = { list: async () => ({ kind: "listed", videos: [1, 2, 3, 4].map((n) => ({ itemKey: videoOf(n), title: `Video number ${n}`, publishedAt: new Date(now.getTime() - n * DAY) })) }) };
    const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
    const pictureOf = async (key: string) => (key === videoOf(2) ? null : JPEG);
    forgetLists();
    const forMaya = await appCustomerVideos(maya.id, { call: coming.id }, new Date(), { reader, pictureOf });
    check("the app takes it", isCustomerVideos(forMaya), forMaya);
    check("the heading names him: \"Sam's newest videos\"", forMaya.title === CUSTOMER_VIDEOS_WORDS.title(sam.name), forMaya.title);
    check("three videos, the newest first", forMaya.videos.map((video) => video.key).join() === [1, 2, 3].map(videoOf).join());
    check("each with its picture inside the answer; one whose picture did not come stays, with none", forMaya.videos[0].picture === JPEG.toString("base64") && forMaya.videos[1].picture === null && forMaya.videos[2].picture !== null);
    const byPerson = await appCustomerVideos(maya.id, { person: sam.id }, new Date(), { reader, pictureOf });
    check("the same row on her screen about him", JSON.stringify(byPerson) === JSON.stringify(forMaya));
    const asListed = await appCustomerVideos(maya.id, { person: sam.id }, new Date(), { reader, pictureOf, name: "Sam Hostname" });
    check("there under the name her list of people has for him", asListed.title === CUSTOMER_VIDEOS_WORDS.title("Sam Hostname") && asListed.videos.length === 3, asListed.title);
    const forPetra = await appCustomerVideos(petra.id, { person: sam.id }, new Date(), { reader, pictureOf });
    check("a host he never booked is sent nothing, and no name", JSON.stringify(forPetra) === EMPTY);
    check("nor is she, asking with Maya's call", JSON.stringify(await appCustomerVideos(petra.id, { call: coming.id }, new Date(), { reader, pictureOf })) === EMPTY);
    check("the row holds nothing that says who he is but his name", !JSON.stringify(forMaya).includes(sam.id) && !JSON.stringify(forMaya).includes(CHANNEL));

    console.log("\n5. The row's address");
    check("the app asks by a call's number or a person's mark", rowAddress({ call: coming.id }) === `/api/app/customer-videos?call=${coming.id}`);
    check("nobody who is not signed in is answered", refusal(await row(null, `?call=${coming.id}`)) === "not_signed_in");
    const samsMark = markFor("contact", maya.id, sam.id);
    // With his slide ON, whatever is tried here is decided before YouTube would be asked.
    const notHers = await Promise.all([row(petra, `?call=${coming.id}`), row(petra, `?contact=${encodeURIComponent(samsMark)}`), row(maya, `?person=${sam.id}`), row(maya, ""), row(maya, "?call=nope"), row(maya, "?contact=nope"), row(maya, `?call=${coming.id}&contact=${encodeURIComponent(samsMark)}`), row(maya, "?contact=%00"), row(sam, `?call=${coming.id}`)]);
    check("another host, an account id in place of the mark, no call or person, both, or nonsense: an empty row, never an error", notHers.every((one) => one.status === 200 && one.text === EMPTY), notHers.map((one) => `${one.status} ${one.text.slice(0, 40)}`));
    await press(sam, channelLine.id, slideBody({ channel: CHANNEL }, false));
    const offNow = await Promise.all([row(maya, `?call=${coming.id}`), row(maya, `?contact=${encodeURIComponent(samsMark)}`)]);
    check("his slide off: Maya is sent an empty row that the app takes and nothing may keep", offNow.every((one) => one.status === 200 && one.text === EMPTY && isCustomerVideos(one.json as AppCustomerVideos) && String(one.headers["cache-control"]).includes("no-store")), offNow.map((one) => `${one.status} ${one.headers["cache-control"]}`));

    console.log("\n6. Nothing that must not be in the apps");
    const ids = [maya.id, sam.id, petra.id];
    check("no answer holds an account id", answered.every((one) => ids.every((id) => !one.text.includes(id))));
    check("no answer speaks of a project, a contribution, a diary or a tip", answered.every((one) => !/project|contribut|diary|\btip\b|\btips\b/i.test(one.text)));
  } finally {
    const ids = made;
    if (ids.length > 0) {
      const step = async (label: string, work: () => Promise<unknown>) => work().catch((error) => check(`afterwards: ${label}`, false, String(error).slice(0, 200)));
      await step("attempt limits", () => db.delete(schema.rateLimit));
      if (callIds.length) await step("who joined", () => db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, callIds)));
      await step("requests", () => db.delete(schema.bookings).where(or(inArray(schema.bookings.hostId, ids), inArray(schema.bookings.customerId, ids))));
      if (callIds.length) await step("calls", () => db.delete(schema.calls).where(inArray(schema.calls.id, callIds)));
      await step("emails", () => db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `appvid-${RUN}-%`)));
      await step("sources", () => db.delete(schema.postSources).where(inArray(schema.postSources.userId, ids)));
      await step("accounts on networks", () => db.delete(schema.socialAccounts).where(inArray(schema.socialAccounts.userId, ids)));
      await step("host settings", () => db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids)));
      await step("profiles", () => db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids)));
      await step("sessions", () => db.delete(schema.session).where(inArray(schema.session.userId, ids)));
      await step("logins", () => db.delete(schema.account).where(inArray(schema.account.userId, ids)));
      await step("people", () => db.delete(schema.user).where(inArray(schema.user.id, ids)));
    }
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
