/**
 * Testing tool: a customer's newest videos, shown to the host he books
 * (plans/166-a-customers-videos-for-his-host.md, part 1: the website). It checks that
 *
 *   - the slide is the person's own: nobody else can switch it on, it is given for one channel and is off again when
 *     another channel is linked in its place, and it can always be switched off;
 *   - the row is shown to a host he booked (a booked call still to come or running, or a call she hosted that took
 *     place), three videos at most, the newest first, without a video Connect took down or one whose title the
 *     message filter refuses;
 *   - and to nobody else: not with the slide off, not across a block, not while his account is paused or closed, not
 *     for a waiting request, a cancelled call, a stopped call, a test call, a call he missed, a call where she was
 *     HIS customer, a host he only follows, another host, or himself;
 *   - a picture is handed only for a video that stands in her row at that moment;
 *   - the two addresses answer nobody who is not signed in, and the pages show the slide.
 *
 * YouTube is pretended for the rules: nothing here asks a network. It makes its own people (two sign up for real, to
 * open pages; the rest are written straight to the database) and removes what it made. It empties the attempt limits
 * (it signs people up), so it only runs against a database made for checking (its name must end in "_check").
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/customer-videos-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import http from "node:http";
import { and, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { APP_HEADER } from "../src/lib/app-door/rules";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const RUN = randomUUID().slice(0, 8);
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const ZONE = "America/New_York";

let failures = 0;
function check(label: string, ok: boolean, detail: unknown = "") {
  const shown = typeof detail === "string" ? detail : JSON.stringify(detail);
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${!ok && shown ? `  (${shown.slice(0, 400)})` : ""}`);
  if (!ok) failures++;
}
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
type Jar = Map<string, string>;
const asCookie = (jar: Jar) => [...jar].map(([name, value]) => `${name}=${value}`).join("; ");

/** One request to the app, the way a browser would send it. Cookies are kept in the jar. Redirects are not followed. */
async function send(path: string, options: { body?: unknown; jar?: Jar } = {}): Promise<{ status: number; text: string; keep: string }> {
  const headers: Record<string, string> = { origin: BASE };
  if (options.body !== undefined) headers["content-type"] = "application/json";
  if (options.jar?.size) headers.cookie = asCookie(options.jar);
  const response = await fetch(path.startsWith("http") ? path : `${BASE}${path}`, { method: options.body !== undefined ? "POST" : "GET", headers, body: options.body !== undefined ? JSON.stringify(options.body) : undefined, redirect: "manual" });
  for (const cookie of response.headers.getSetCookie()) {
    const [pair] = cookie.split(";");
    const at = pair.indexOf("=");
    options.jar?.set(pair.slice(0, at).trim(), pair.slice(at + 1));
  }
  return { status: response.status, text: await response.text(), keep: response.headers.get("cache-control") ?? "" };
}

/** A channel's lasting number, made up for this run: "UC" and 22 letters. */
const channelOf = (letter: string) => `UC${(RUN + letter.repeat(22)).slice(0, 22)}`;
/** A video's number, made up for this run: 11 letters. */
const videoOf = (n: number) => `${RUN}v${String(n).padStart(2, "0")}`;

async function main() {
  requireLocalDatabase();
  const setting = new URL(process.env.DATABASE_URL ?? "");
  for (const override of ["database", "dbname", "host", "hostaddr", "port", "service"]) {
    if (setting.searchParams.has(override)) throw new Error(`DATABASE_URL must name its database in the address itself, not with "?${override}=".`);
  }
  const { db, schema } = await import("../src/db");
  const [{ name: database }] = (await db.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
  if (!database.endsWith("_check")) throw new Error(`This script empties the attempt limits, so it only runs against a database made for checking (a name ending in "_check"), not "${database}".`);
  const V = await import("../src/lib/customer-videos/shown");
  const { forgetLists } = await import("../src/lib/customer-videos/list");
  const { confirmSocialByLogin } = await import("../src/lib/profiles/profiles");
  const { disconnectOwn } = await import("../src/lib/profiles/disconnect");
  const { accountsForHost } = await import("../src/lib/profiles/photo");
  const { block, unblock } = await import("../src/lib/safety/blocks");
  type Reader = import("../src/lib/posts/youtube").YouTubeReader;
  type ListAnswer = import("../src/lib/posts/youtube").ListAnswer;
  if ((await send("/login").catch(() => ({ status: 0 }))).status !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);

  // Is the app at BASE really working on this same database? A switch is turned here, the app is asked whether it
  // sees it, and the row is put back. Nobody is signed up before this has passed: a person signed up through an app
  // on another database would be left there. (Asked at the phone apps' start address, with node's own request: the
  // usual `fetch` adds a browser's mark, which that address refuses.)
  {
    const { setSwitches } = await import("../src/lib/safety/switches");
    const updateNeeded = () =>
      new Promise<boolean | null>((resolve) => {
        http
          .get(new URL(`${BASE}/api/app/start`), { headers: { [APP_HEADER]: "android 1.0.0" } }, (response) => {
            const chunks: Buffer[] = [];
            response.on("data", (chunk: Buffer) => chunks.push(chunk));
            response.on("end", () => {
              try {
                resolve((JSON.parse(Buffer.concat(chunks).toString("utf8")) as { updateNeeded?: boolean }).updateNeeded ?? null);
              } catch {
                resolve(null);
              }
            });
          })
          .on("error", () => resolve(null));
      });
    const [rowBefore] = await db.select().from(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));
    let sees = false;
    try {
      await setSwitches({ appOldestVersion: "9000.0.0" });
      const high = await updateNeeded();
      await setSwitches({ appOldestVersion: "" });
      sees = high === true && (await updateNeeded()) === false;
    } finally {
      if (!rowBefore) await db.delete(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));
      else await db.insert(schema.siteSwitches).values(rowBefore).onConflictDoUpdate({ target: schema.siteSwitches.id, set: rowBefore });
    }
    if (!sees) throw new Error(`The app at ${BASE} does not see changes made in the database "${database}". It is running against another database; nothing was changed there.`);
  }

  const accounts = schema.socialAccounts;
  const now = new Date();
  const made: string[] = [];
  const callIds: string[] = [];
  const refusedKeys: string[] = [];

  try {
    await db.delete(schema.rateLimit);
    type Person = { id: string; name: string; jar: Jar };
    /** Signs up the way the form does, and opens the link in the confirmation email. */
    const signUp = async (name: string): Promise<Person> => {
      const email = `custvid-${RUN}-${name.toLowerCase()}@example.test`;
      const person: Person = { id: "", name: `${name} Custvid ${RUN}`, jar: new Map() };
      await send("/api/auth/sign-up/email", { body: { name: person.name, email, password: randomBytes(12).toString("base64url"), callbackURL: "/welcome" } });
      let link = "";
      for (let i = 0; i < 25 && !link; i++) {
        const found = await db.select().from(schema.emailOutbox).where(and(eq(schema.emailOutbox.to, email), like(schema.emailOutbox.subject, "%Confirm your email%"))).orderBy(desc(schema.emailOutbox.createdAt)).limit(1);
        link = found[0]?.body.match(/https?:\/\/\S+/)?.[0] ?? "";
        if (!link) await pause(200);
      }
      if (!link) throw new Error(`No confirmation email for ${email}`);
      await send(link, { jar: person.jar });
      person.id = (await db.select().from(schema.user).where(eq(schema.user.email, email)))[0].id;
      made.push(person.id);
      await db.update(schema.user).set({ adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: ZONE }).where(eq(schema.user.id, person.id));
      return person;
    };
    /** A person who never signs in here, written straight to the database. */
    const person = async (name: string) => {
      const id = `cv-${RUN}-${name.toLowerCase()}`;
      await db.insert(schema.user).values({ id, name: `${name} Custvid ${RUN}`, email: `custvid-${RUN}-${name.toLowerCase()}@example.test`, emailVerified: true, adultConfirmedAt: now, termsAcceptedAt: now, termsVersion: TERMS_VERSION, timeZone: ZONE });
      made.push(id);
      return { id, name: `${name} Custvid ${RUN}` };
    };
    // A host with a real price: no call is ever free (the founder).
    const asHost = (userId: string, name: string) => db.insert(schema.hostProfiles).values({ userId, handle: `cv${RUN}${name}`, handleKey: `cv${RUN}${name}`, displayName: `${name} Display`, pricePer15Cents: 2000, status: "approved", usConfirmedAt: now });
    /**
     * A call of 30 minutes with the request it came from. `from`: how long from now it starts (less than nothing: it is
     * over). `inIt`: who joined, for a call that is over.
     */
    const callOf = async (hostId: string, customerId: string, from: number, options: { inIt?: string[]; source?: "admin"; cancelled?: boolean } = {}) => {
      const startsAt = new Date(Math.floor((now.getTime() + from) / 1000) * 1000);
      const endsAt = new Date(startsAt.getTime() + 30 * MINUTE);
      const [row] = await db.insert(schema.calls).values({ hostId, customerId, startsAt, endsAt, roomName: `custvid-${randomUUID()}`, pricePer15Cents: 2000, cancelledAt: options.cancelled ? now : null }).returning();
      callIds.push(row.id);
      await db.insert(schema.bookings).values({ hostId, customerId, startsAt, endsAt, lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 2000, totalCents: 4000, freeCancelMinutes: 0, note: "", stage: options.cancelled ? "cancelled" : "accepted", requestKey: randomUUID(), requestedAt: now, decidedAt: now, callId: row.id, ...(options.source ? { source: options.source } : {}) });
      const inIt = from < 0 ? (options.inIt ?? [hostId, customerId]) : [];
      if (inIt.length) await db.insert(schema.attendanceEvents).values(inIt.map((id) => ({ provider: "custvid", providerEventId: randomUUID(), callId: row.id, type: "participant_joined", participantIdentity: id, providerTime: startsAt, payload: "{}" })));
      return row;
    };
    /** A request that still waits for the host: sent, with no call yet. */
    const waitingRequest = async (hostId: string, customerId: string) => {
      const startsAt = new Date(Math.floor((now.getTime() + 2 * DAY) / 1000) * 1000);
      await db.insert(schema.bookings).values({ hostId, customerId, startsAt, endsAt: new Date(startsAt.getTime() + 30 * MINUTE), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 2000, totalCents: 4000, freeCancelMinutes: 0, note: "", stage: "waiting", requestKey: randomUUID(), requestedAt: now });
    };

    const maya = await signUp("Maya");
    const sam = await signUp("Sam");
    const [petra, hanna, carla, fay, gina, nora, missy, tessa, stella, olga] = await Promise.all(["Petra", "Hanna", "Carla", "Fay", "Gina", "Nora", "Missy", "Tessa", "Stella", "Olga"].map(person));
    await asHost(maya.id, "maya");
    for (const [host, name] of [[petra, "petra"], [hanna, "hanna"], [carla, "carla"], [fay, "fay"], [nora, "nora"], [missy, "missy"], [tessa, "tessa"], [stella, "stella"]] as const) await asHost(host.id, name);

    const coming = await callOf(maya.id, sam.id, 2 * DAY); // Maya: a booked call still to come (also their first)
    await callOf(petra.id, sam.id, -2 * DAY); // Petra: hosted a call with him that took place
    await waitingRequest(hanna.id, sam.id); // Hanna: only a request that waits
    await callOf(carla.id, sam.id, 2 * DAY, { cancelled: true }); // Carla: only a cancelled call
    await db.insert(schema.follows).values({ followerId: sam.id, hostId: fay.id, how: "self", createdAt: now }); // Fay: he only follows her
    await callOf(sam.id, gina.id, -3 * DAY); // Gina: she was HIS customer
    await callOf(missy.id, sam.id, -2 * DAY, { inIt: [missy.id] }); // Missy: a call he missed
    await callOf(tessa.id, sam.id, 2 * DAY, { source: "admin" }); // Tessa: a test call the founder set up
    await db.insert(schema.follows).values({ followerId: sam.id, hostId: tessa.id, how: "self", createdAt: now }); // (he follows her too: she is handed his photo, so only the rule of the test call keeps her out)
    const stopped = await callOf(stella.id, sam.id, -5 * MINUTE, { inIt: [] }); // Stella: a running call that was stopped
    await db.update(schema.calls).set({ safetyEndedAt: now, safetyEndedBy: stella.id }).where(eq(schema.calls.id, stopped.id));
    const norasOwn = await callOf(nora.id, olga.id, 2 * DAY); // Nora: a host with no tie to Sam

    const CHANNEL = channelOf("a");
    const OTHER = channelOf("b");
    /** The pretend YouTube: five videos in Sam's channel, the newest first, and how often each channel was asked for. */
    const titles = ["Sunday pasta for 40", "Knife skills, slowly", "you slut", "Bread without a mixer", "My first video"];
    const lists = new Map<string, ListAnswer>([
      [CHANNEL, { kind: "listed", videos: titles.map((title, i) => ({ itemKey: videoOf(i + 1), title, publishedAt: new Date(now.getTime() - (i + 1) * DAY) })) }],
      [OTHER, { kind: "listed", videos: [{ itemKey: videoOf(9), title: "From the other channel", publishedAt: new Date(now.getTime() - DAY) }] }],
    ]);
    const asked: string[] = [];
    const reader: Reader = { list: async (key) => (asked.push(key), lists.get(key) ?? { kind: "no_account" }) };
    const rowKeys = async (hostId: string, ask: Parameters<typeof V.rowFor>[1]) => (await V.rowFor(hostId, ask, new Date(), { reader })).map((video) => video.key);
    const about = (personId: string) => ({ person: personId });
    const shownTo = async (hostId: string) => (await rowKeys(hostId, about(sam.id))).length > 0;
    const three = [videoOf(1), videoOf(2), videoOf(4)];
    const same = (a: string[], b: string[]) => a.length === b.length && a.every((one, i) => one === b[i]);

    // ----------------------------------------------------------------------
    console.log("\n1. His own slide");
    await confirmSocialByLogin({ userId: sam.id, network: "youtube", accountId: CHANNEL, username: `samcooks${RUN}` });
    await confirmSocialByLogin({ userId: sam.id, network: "tiktok", accountId: `tt-${RUN}`, username: `samcooks${RUN}` });
    const lineOf = async (userId: string, network: string) => (await db.select().from(accounts).where(and(eq(accounts.userId, userId), eq(accounts.network, network))))[0];
    const youtube = await lineOf(sam.id, "youtube");
    const tiktok = await lineOf(sam.id, "tiktok");
    // On from the moment the channel is linked (the founder, 1 January 2027; plans/205-one-videos-slide.md).
    check("a linked channel has the slide, and it is on from the moment it is linked", V.canShowVideos(youtube) && V.saidYes(youtube) && youtube.hostVideosFor === CHANNEL && youtube.hostVideosAt !== null && (await V.channelSaidYesFor(sam.id)) === CHANNEL);
    check("he switches it off: the yes and its moment are gone", (await V.setShown(sam.id, youtube.id, CHANNEL, false, new Date())) && (await V.channelSaidYesFor(sam.id)) === null && (await lineOf(sam.id, "youtube")).hostVideosAt === null);
    check("an account that is not a YouTube channel has no slide, and cannot be switched on", !V.canShowVideos(tiktok) && !(await V.setShown(sam.id, tiktok.id, `tt-${RUN}`, true, new Date())) && (await lineOf(sam.id, "tiktok")).hostVideosFor === null);
    check("while it is off, nobody is shown anything", !(await shownTo(maya.id)) && !(await shownTo(petra.id)) && asked.length === 0);
    check("nobody else can switch it on for him", !(await V.setShown(maya.id, youtube.id, CHANNEL, true, new Date())) && (await lineOf(sam.id, "youtube")).hostVideosFor === null);
    check("a yes for another channel than the linked one is refused", !(await V.setShown(sam.id, youtube.id, OTHER, true, new Date())) && (await V.channelSaidYesFor(sam.id)) === null);
    check("something that is not an account's number is refused, not an error", !(await V.setShown(sam.id, "not-an-id", CHANNEL, true, new Date())));
    check("he switches it on: it is kept with the channel and the moment", (await V.setShown(sam.id, youtube.id, CHANNEL, true, new Date())) && (await V.channelSaidYesFor(sam.id)) === CHANNEL && V.saidYes(await lineOf(sam.id, "youtube")) && (await lineOf(sam.id, "youtube")).hostVideosAt !== null);

    // ----------------------------------------------------------------------
    console.log("\n2. Who is shown the row");
    const handedNames = new Map<string, boolean>();
    for (const host of [missy, tessa, stella]) if ((await accountsForHost(host.id, [sam.id])).has(sam.id)) handedNames.set(host.id, true);
    const mayasRow = await V.rowFor(maya.id, about(sam.id), new Date(), { reader });
    check("Maya, whose booked call with him is still to come, is shown three videos, the newest first", same(mayasRow.map((video) => video.key), three), mayasRow);
    check("each with its title and day, and nothing else", mayasRow[0]?.title === "Sunday pasta for 40" && Object.keys(mayasRow[0] ?? {}).sort().join() === "at,key,title" && !Number.isNaN(new Date(mayasRow[0]?.at ?? "").getTime()));
    check("a video whose title the message filter refuses is left out, and the next one moves up", !mayasRow.some((video) => video.key === videoOf(3)) && mayasRow[2]?.key === videoOf(4));
    check("asked for by her call's number, it is the same row", same(await rowKeys(maya.id, { call: coming.id }), three));
    check("Petra, who hosted a call with him that took place, is shown it too", same(await rowKeys(petra.id, about(sam.id)), three));
    check("YouTube was asked once for all of that", asked.length === 1 && asked[0] === CHANNEL, asked);
    check("a host with only a waiting request is not shown it, though she is shown his account's name", !(await shownTo(hanna.id)) && (await accountsForHost(hanna.id, [sam.id])).has(sam.id));
    check("nor a host whose call with him was cancelled", !(await shownTo(carla.id)));
    check("nor a host he only follows, though she too is shown his account's name", !(await shownTo(fay.id)) && (await accountsForHost(fay.id, [sam.id])).has(sam.id));
    check("nor someone who was HIS customer", !(await shownTo(gina.id)));
    check("nor a host whose call he missed, one with a test call, or one whose call was stopped", !(await shownTo(missy.id)) && !(await shownTo(tessa.id)) && !(await shownTo(stella.id)));
    check("each of those three is handed his account's name, so it is the rule of the booked call that keeps her out", [missy.id, tessa.id, stella.id].every((id) => handedNames.has(id)), [...handedNames.keys()]);
    check("nor a host with no tie to him, nor he himself", !(await shownTo(nora.id)) && !(await shownTo(sam.id)));
    check("a host who is shown his row cannot get it with the number of a call she does not host", (await rowKeys(petra.id, { call: coming.id })).length === 0 && same(await rowKeys(petra.id, about(sam.id)), three));
    check("a call's number gives nothing to someone who does not host that call", (await rowKeys(sam.id, { call: coming.id })).length === 0 && (await rowKeys(nora.id, { call: coming.id })).length === 0 && (await rowKeys(maya.id, { call: norasOwn.id })).length === 0 && (await rowKeys(maya.id, { call: randomUUID() })).length === 0 && (await rowKeys(maya.id, { call: "not-an-id" })).length === 0);

    // ----------------------------------------------------------------------
    console.log("\n3. When not even she is shown it");
    // With Petra, whose call with him is over: a block also cancels a coming call of the two (plans/143), which is another case.
    await block({ blockerId: sam.id, blockedId: petra.id, now: new Date() });
    check("he blocked her: nothing", !(await shownTo(petra.id)));
    await unblock(sam.id, petra.id);
    await block({ blockerId: petra.id, blockedId: sam.id, now: new Date() });
    check("she blocked him: nothing", !(await shownTo(petra.id)));
    await unblock(petra.id, sam.id);
    check("with the block gone it is back", (await shownTo(petra.id)) && (await shownTo(maya.id)));
    await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, sam.id));
    check("his account is paused: nothing", !(await shownTo(maya.id)) && !(await shownTo(petra.id)));
    await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, sam.id));
    await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, maya.id));
    check("her own pause changes nothing", await shownTo(maya.id));
    await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, maya.id));
    await db.update(schema.user).set({ closedAt: new Date() }).where(eq(schema.user.id, sam.id));
    check("his account is closed: nothing", !(await shownTo(maya.id)) && !(await shownTo(petra.id)));
    await db.update(schema.user).set({ closedAt: null }).where(eq(schema.user.id, sam.id));
    await db.update(schema.calls).set({ cancelledAt: new Date() }).where(eq(schema.calls.id, coming.id));
    check("her call with him is cancelled, and it was their only one: nothing", !(await shownTo(maya.id)));
    await db.update(schema.calls).set({ cancelledAt: null }).where(eq(schema.calls.id, coming.id));

    // ----------------------------------------------------------------------
    console.log("\n4. What is left out, and a picture");
    await db.insert(schema.postRefusals).values({ network: "youtube", itemKey: videoOf(1), by: "check" });
    refusedKeys.push(videoOf(1));
    check("a video Connect took down is left out at once, and the next one moves up", same(await rowKeys(maya.id, about(sam.id)), [videoOf(2), videoOf(4), videoOf(5)]));
    const pictureAt = (hostId: string, ask: Parameters<typeof V.rowFor>[1], place: number) => V.pictureAt(hostId, ask, place, new Date(), { reader });
    check("a picture is handed for the video at each place of her row, and for no place beyond it", same(await Promise.all([0, 1, 2].map(async (place) => (await pictureAt(maya.id, about(sam.id), place)) ?? "none")), [videoOf(2), videoOf(4), videoOf(5)]) && (await pictureAt(maya.id, about(sam.id), 3)) === null && (await pictureAt(maya.id, about(sam.id), -1)) === null && (await pictureAt(maya.id, about(sam.id), 0.5)) === null);
    const marked = (mark: string) => V.pictureAt(maya.id, about(sam.id), 0, new Date(), { reader, mark });
    const rowNow = await V.rowFor(maya.id, about(sam.id), new Date(), { reader });
    check("asked for with the mark of the row as it stands, the picture comes; with the mark of the row before the take-down, none", (await marked(V.rowMark(rowNow))) === videoOf(2) && (await marked(V.rowMark([{ key: videoOf(1), title: "", at: "" }, ...rowNow.slice(0, 2)]))) === null && (await marked("000000000000")) === null);
    check("so never for the video that was taken down or the one the filter refuses", !(await Promise.all([0, 1, 2, 3, 4].map((place) => pictureAt(maya.id, about(sam.id), place)))).some((key) => key === videoOf(1) || key === videoOf(3)));
    check("not to a host who is not shown the row, and not to him", (await pictureAt(hanna.id, about(sam.id), 0)) === null && (await pictureAt(nora.id, { call: coming.id }, 0)) === null && (await pictureAt(sam.id, about(sam.id), 0)) === null);
    await db.delete(schema.postRefusals).where(inArray(schema.postRefusals.itemKey, refusedKeys));
    forgetLists();
    const down: Reader = { list: async () => ({ kind: "unavailable" }) };
    check("YouTube gives no list: no row, and no error", (await V.rowFor(maya.id, about(sam.id), new Date(), { reader: down })).length === 0);
    forgetLists();

    // ----------------------------------------------------------------------
    console.log("\n5. Switched off, another channel, unlinked");
    check("an 'off' from an old page, whatever channel it showed, switches it off", (await V.setShown(sam.id, youtube.id, OTHER, false, new Date())) && (await V.channelSaidYesFor(sam.id)) === null && (await lineOf(sam.id, "youtube")).hostVideosAt === null);
    check("off: no row and no picture for anyone", !(await shownTo(maya.id)) && !(await shownTo(petra.id)) && (await V.pictureAt(maya.id, about(sam.id), 0, new Date(), { reader })) === null);
    await V.setShown(sam.id, youtube.id, CHANNEL, true, new Date());
    check("on again: it is back", await shownTo(maya.id));
    await confirmSocialByLogin({ userId: sam.id, network: "youtube", accountId: CHANNEL, username: `samcooksnew${RUN}` });
    check("the same channel under a new name keeps his yes", (await V.channelSaidYesFor(sam.id)) === CHANNEL);
    await confirmSocialByLogin({ userId: sam.id, network: "youtube", accountId: OTHER, username: `samother${RUN}` });
    const replaced = await lineOf(sam.id, "youtube");
    check("another channel linked in its place: the new channel's videos are shown from that moment, and nothing of the old one's", replaced.id === youtube.id && replaced.providerAccountId === OTHER && replaced.hostVideosFor === OTHER && V.saidYes(replaced) && same(await rowKeys(maya.id, about(sam.id)), [videoOf(9)]));
    await V.setShown(sam.id, replaced.id, OTHER, false, new Date());
    check("a yes from the old page, for the channel before, is refused", !(await V.setShown(sam.id, replaced.id, CHANNEL, true, new Date())) && (await V.channelSaidYesFor(sam.id)) === null);
    // (Should a channel's number ever change without the yes being cleared, the yes does not count for the new number.)
    await db.update(accounts).set({ hostVideosFor: CHANNEL, hostVideosAt: new Date() }).where(eq(accounts.id, replaced.id));
    check("a yes that is kept for another number than the linked channel's counts for nothing", (await V.channelSaidYesFor(sam.id)) === null && !V.saidYes(await lineOf(sam.id, "youtube")) && !(await shownTo(maya.id)));
    check("he says yes for the new channel: its videos are shown, not the old one's", (await V.setShown(sam.id, replaced.id, OTHER, true, new Date())) && same(await rowKeys(maya.id, about(sam.id)), [videoOf(9)]));
    // A video the person hid on their own page ("Hidden. Only I see this.") is not shown to the hosts they book either.
    const [ownSource] = await db.insert(schema.postSources).values({ userId: sam.id, network: "youtube", accountKey: OTHER, nameKey: `samother${RUN}`, isOn: true, startedAt: new Date(), lookedAt: new Date(), nextLookAt: new Date(Date.now() + 86_400_000) }).returning();
    const [ownPost] = await db.insert(schema.networkPosts).values({ sourceId: ownSource.id, userId: sam.id, network: "youtube", itemKey: videoOf(9), words: "hidden by himself", publishedAt: new Date(), state: "hidden", checkedAt: new Date() }).returning();
    const whileHidden = await rowKeys(maya.id, about(sam.id));
    await db.update(schema.networkPosts).set({ state: "shown" }).where(eq(schema.networkPosts.id, ownPost.id));
    check("a video he hid on his own page is not in the row for his hosts, and is back once he shows it again", same(whileHidden, []) && same(await rowKeys(maya.id, about(sam.id)), [videoOf(9)]), whileHidden.join());
    await db.delete(schema.networkPosts).where(eq(schema.networkPosts.id, ownPost.id));
    await db.delete(schema.postSources).where(eq(schema.postSources.id, ownSource.id));

    // ----------------------------------------------------------------------
    console.log("\n6. The addresses and the pages");
    const signedOut = await send(`/api/customer-videos?person=${sam.id}`);
    check("the row's address answers nobody who is not signed in", signedOut.status === 401 && !signedOut.text.includes(videoOf(9)));
    const noPicture = await send(`/api/customer-videos/picture?person=${sam.id}&n=0`);
    check("nor does a picture's address: not found", noPicture.status === 404);
    await V.setShown(sam.id, replaced.id, OTHER, false, new Date());
    const empty = await send(`/api/customer-videos?call=${coming.id}`, { jar: maya.jar });
    check("signed in, with his slide off: an empty row that nothing may keep", empty.status === 200 && empty.text === '{"videos":[]}' && empty.keep.includes("no-store"), empty);
    const badAsks = await Promise.all([`/api/customer-videos`, `/api/customer-videos?call=nope`, `/api/customer-videos?call=${coming.id}&person=${sam.id}`, `/api/customer-videos?person=%00`, `/api/customer-videos/picture?person=%00&n=0`, `/api/customer-videos/picture?call=${coming.id}&n=7`, `/api/customer-videos/picture?call=${coming.id}&n=0&v=nope`].map((path) => send(path, { jar: maya.jar })));
    check("an address that names no call or person, both, or something that is no number at all, is an empty row or 'not found', never an error", badAsks.every((one) => (one.status === 200 && one.text === '{"videos":[]}') || one.status === 404), badAsks.map((one) => one.status));
    const picture = await send(`/api/customer-videos/picture?call=${coming.id}&n=0&v=000000000000`, { jar: maya.jar });
    check("signed in, with his slide off: no picture", picture.status === 404 && picture.keep.includes("no-store"));
    const samsAccount = await send("/account", { jar: sam.jar });
    check('his Account page has the one slide beside the channel, "Show my YouTube videos", off, with no line under it', samsAccount.status === 200 && samsAccount.text.includes('data-videos-slide="off"') && samsAccount.text.includes("Show my YouTube videos") && !samsAccount.text.includes("hosts I book") && !samsAccount.text.includes("data-videos-on"));
    await V.setShown(sam.id, replaced.id, OTHER, true, new Date());
    const samsOn = (await send("/account", { jar: sam.jar })).text;
    check("and on once he switched it on, with no line under it either", samsOn.includes('data-videos-slide="on"') && !samsOn.includes("data-videos-on") && !samsOn.includes("Hosts you book see"));
    check("his TikTok account has none", ((await send("/account", { jar: sam.jar })).text.match(/data-videos-slide="/g) ?? []).length === 1);
    // Maya hosts: her linked channel stands on her Account page too, as everyone's (plans/206), and the slide with it (rule 4).
    await confirmSocialByLogin({ userId: maya.id, network: "youtube", accountId: channelOf("c"), username: `mayatalks${RUN}` });
    const hosting = await send("/account", { jar: maya.jar });
    const S = await import("../src/lib/profiles/videos-slide");
    const { setSwitches } = await import("../src/lib/safety/switches");
    const slides = (text: string) => (text.match(/data-videos-slide="(on|off)"/g) ?? []).join();
    // Nothing stands under the slide, on or off (the founder, 1 January 2027: "Remove both"): "" is the only right answer.
    const lines = (text: string) => ["data-videos-on", "Hosts you book see", "appear on your"].filter((gone) => text.includes(gone)).join();
    const sourceOf = async (userId: string) => (await db.select().from(schema.postSources).where(eq(schema.postSources.userId, userId)))[0];
    const mayasLine = await lineOf(maya.id, "youtube");
    const mayasPress = (on: boolean, paused = false) => S.setVideosSlide({ userId: maya.id, accountId: mayasLine.id, channel: channelOf("c"), on, paused });
    check('a host finds ONE slide beside her channel on her Account page, "Show my YouTube videos", on from the moment she linked it: her posts and her videos for the hosts she books', hosting.status === 200 && slides(hosting.text) === 'data-videos-slide="on"' && lines(hosting.text) === "" && hosting.text.includes("Show my YouTube videos") && !hosting.text.includes("hosts I book") && !hosting.text.includes("data-host-videos-slide") && (await sourceOf(maya.id))?.isOn === true && V.saidYes(mayasLine), `${slides(hosting.text)} ${lines(hosting.text)}`);
    check("and not on her Hosting page, where her accounts are not listed any more", !(await send("/host", { jar: maya.jar })).text.includes("data-videos-slide"));

    // ----------------------------------------------------------------------
    console.log("\n6a. One press moves both (plans/205-one-videos-slide.md)");
    const offPress = await mayasPress(false);
    const hostingOff = (await send("/account", { jar: maya.jar })).text;
    check("off: her posts stop and the hosts she books are shown nothing; she is told what became of her posts; the page shows it off, with no line", offPress?.posts === "off" && (await sourceOf(maya.id))?.isOn === false && !V.saidYes(await lineOf(maya.id, "youtube")) && slides(hostingOff) === 'data-videos-slide="off"' && lines(hostingOff) === "", `${offPress?.posts} ${slides(hostingOff)} ${lines(hostingOff)}`);
    // An account from before the one slide can have one of the two on and the other off.
    await db.update(schema.postSources).set({ isOn: true }).where(eq(schema.postSources.userId, maya.id));
    const halfOn = (await send("/account", { jar: maya.jar })).text;
    check("with only her posts on, the slide stands on, and only that line is under it", slides(halfOn) === 'data-videos-slide="on"' && lines(halfOn) === "", `${slides(halfOn)} ${lines(halfOn)}`);
    await mayasPress(false);
    await V.setShown(maya.id, mayasLine.id, channelOf("c"), true, new Date());
    const otherHalf = (await send("/account", { jar: maya.jar })).text;
    check("with only her videos for the hosts she books on, it stands on too, with the other line", slides(otherHalf) === 'data-videos-slide="on"' && lines(otherHalf) === "", `${slides(otherHalf)} ${lines(otherHalf)}`);
    check("and one press off then switches off whatever was on", (await mayasPress(false))?.posts === "off" && (await sourceOf(maya.id))?.isOn === false && !V.saidYes(await lineOf(maya.id, "youtube")));
    const pausedPress = await mayasPress(true, true);
    check("a paused host's press on shows her videos to the hosts she books, and switches no posts on", pausedPress?.posts === null && (await sourceOf(maya.id))?.isOn === false && V.saidYes(await lineOf(maya.id, "youtube")));
    const onPress = await mayasPress(true);
    check("on: both again, and she is told that her videos will appear", onPress?.posts === "on" && (await sourceOf(maya.id))?.isOn === true && V.saidYes(await lineOf(maya.id, "youtube")));
    check("a press from a page that showed another channel than the one linked now switches nothing on: not her videos for hosts, not her posts", (await mayasPress(false)) !== null && (await S.setVideosSlide({ userId: maya.id, accountId: mayasLine.id, channel: OTHER, on: true, paused: false }))?.posts === null && !V.saidYes(await lineOf(maya.id, "youtube")) && (await sourceOf(maya.id))?.isOn === false);
    await mayasPress(true);
    check("somebody else's press on her account, and a press on no account at all, move nothing", (await S.setVideosSlide({ userId: sam.id, accountId: mayasLine.id, channel: channelOf("c"), on: false, paused: false })) === null && (await S.setVideosSlide({ userId: maya.id, accountId: "not-an-id", channel: channelOf("c"), on: false, paused: false })) === null && (await sourceOf(maya.id))?.isOn === true && V.saidYes(await lineOf(maya.id, "youtube")));
    const samsPress = await S.setVideosSlide({ userId: sam.id, accountId: replaced.id, channel: OTHER, on: false, paused: false });
    check("for someone who does not host, the press moves his videos for the hosts he books, says nothing, and opens no source", samsPress?.posts === null && (await V.channelSaidYesFor(sam.id)) === null && (await S.setVideosSlide({ userId: sam.id, accountId: replaced.id, channel: OTHER, on: true, paused: false }))?.posts === null && (await V.channelSaidYesFor(sam.id)) === OTHER && (await sourceOf(sam.id)) === undefined);
    await setSwitches({ postsNetworks: [] });
    const founderOff = (await send("/account", { jar: maya.jar })).text;
    const founderOffPress = await mayasPress(true);
    check("while the founder has posts switched off, her slide is only about the hosts she books: one line, and a press says nothing about her page", slides(founderOff) === 'data-videos-slide="on"' && lines(founderOff) === "" && founderOffPress?.posts === null, `${slides(founderOff)} ${lines(founderOff)} ${founderOffPress?.posts}`);
    check("a press off still stops her posts then, so that off always means nothing is shown", (await mayasPress(false))?.posts === null && (await sourceOf(maya.id))?.isOn === false && !V.saidYes(await lineOf(maya.id, "youtube")));
    await setSwitches({ postsNetworks: ["youtube"] });

    // ----------------------------------------------------------------------
    console.log("\n7. Unlinked");
    await disconnectOwn(sam.id, replaced.id);
    check("he unlinks the channel: the yes is gone with it, and nobody is shown anything", (await lineOf(sam.id, "youtube")) === undefined && (await V.channelSaidYesFor(sam.id)) === null && !(await shownTo(maya.id)) && !(await shownTo(petra.id)));
  } finally {
    // Also someone whose sign-up went through but stopped before the confirmation: found by this run's email addresses.
    const stray = await db.select({ id: schema.user.id }).from(schema.user).where(like(schema.user.email, `custvid-${RUN}-%`)).catch(() => []);
    for (const { id } of stray) if (!made.includes(id)) made.push(id);
    const all = made.length ? made : ["-"];
    const quiet = (work: PromiseLike<unknown>) => Promise.resolve(work).then(() => undefined, (error: Error) => console.log(`  (clean-up: ${error.message.slice(0, 200)})`));
    if (refusedKeys.length) await quiet(db.delete(schema.postRefusals).where(inArray(schema.postRefusals.itemKey, refusedKeys)));
    await quiet(db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, all), inArray(schema.blocks.blockedId, all))));
    await quiet(db.delete(schema.follows).where(inArray(schema.follows.followerId, all)));
    if (callIds.length) await quiet(db.delete(schema.attendanceEvents).where(inArray(schema.attendanceEvents.callId, callIds)));
    await quiet(db.delete(schema.bookings).where(or(inArray(schema.bookings.hostId, all), inArray(schema.bookings.customerId, all))));
    if (callIds.length) await quiet(db.delete(schema.calls).where(inArray(schema.calls.id, callIds)));
    await quiet(db.delete(schema.postSources).where(inArray(schema.postSources.userId, all)));
    await quiet(db.delete(schema.socialAccounts).where(inArray(schema.socialAccounts.userId, all)));
    await quiet(db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, all)));
    await quiet(db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, all)));
    await quiet(db.delete(schema.user).where(inArray(schema.user.id, all)));
    await quiet(db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `custvid-${RUN}-%`)));
    await quiet(db.delete(schema.rateLimit));
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
