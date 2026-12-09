/**
 * Testing tool: YouTube's own message for a new video (plans/103-new-videos-as-posts.md, part 4), against a database
 * made for checking. YouTube and Google's hub are both pretended: nothing here asks a network.
 *
 * What it proves. The helper signs up at the hub only where the site has an address the hub can reach, only for a
 * channel whose slide is on, and not twice within an hour. The hub asking back is answered with its own random
 * words only for a channel Connect really asked about, at an address with Connect's own mark; everything else is
 * "not found" (a changed mark, another channel's topic, a channel whose slide is off, the founder's switch off, an
 * ending nobody asked for). A signed message makes the video a hint and brings the channel's next look forward; a
 * message with a wrong or missing signature, or about another channel, changes nothing. At the next round her
 * channel's list is read, and nothing else is asked of YouTube (plans/105): a video in it becomes a post when it
 * was published after her slide went on, and not when it is old or taken down by staff. A video a message named
 * that the list does not show yet is no post; the list is read once more five minutes later. While a list cannot
 * be read the hints are kept. While a sign-up is alive the list is read once an hour, without one every 15 minutes. A sign-up in its last day is
 * renewed. The hub not answering stops nothing. Switching the slide off and on forgets the hints.
 *
 * It sets the founder's switch for posts, so it only runs against a database made for checking (its name must end
 * in "_check"), never the shared test database. It makes its own people, removes what it made, and puts the switch
 * back as it was. No running app: the address's own code is called directly.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/posts-push-check.ts
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { createHmac, randomUUID } from "node:crypto";
import { and, eq, inArray, like } from "drizzle-orm";
import type { YouTubeReader } from "../src/lib/posts/youtube";
import { requireLocalDatabase } from "./local-only";

const RUN = randomUUID().replace(/-/g, "").slice(0, 8);
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "  ok  " : " FAIL "} ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
}

/** A made-up video number and channel number of the right shape, different in every run. */
const video = (n: number) => `${RUN}v${String(n).padStart(2, "0")}`;
const channel = (name: string) => `UC${RUN}${name.padEnd(14, "x").slice(0, 14)}`;

async function main() {
  requireLocalDatabase();
  const database = new URL(process.env.DATABASE_URL ?? "").pathname.slice(1);
  if (!database.endsWith("_check")) throw new Error(`This script sets the founder's switch for posts, so it only runs against a database made for checking (its name must end in "_check"). This one is "${database}".`);
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("BETTER_AUTH_SECRET is not set. Check .env.local.");

  const { db, schema } = await import("../src/db");
  const U = await import("../src/lib/posts/push");
  const { runPostRound } = await import("../src/lib/posts/jobs");
  const { setSourceOn } = await import("../src/lib/posts/sources");
  const route = await import("../src/app/api/youtube/feed/route");
  const { switches, setSwitches } = await import("../src/lib/safety/switches");
  const { TERMS_VERSION } = await import("../src/lib/terms");

  const sources = schema.postSources;
  const posts = schema.networkPosts;
  const start = new Date();
  const made: string[] = [];
  const before = await switches();
  const siteBefore = process.env.PUBLIC_APP_URL;
  const SITE = "https://connect.example";

  const ANNA = channel("anna");
  const BEA = channel("bea");
  const NOBODY = channel("nobody");

  async function host(name: string, accountKey: string, isOn: boolean) {
    const id = `ppc-${RUN}-${name}`;
    await db.insert(schema.user).values({ id, name: `${name} ${RUN}`, email: `pushcheck-${RUN}-${name}@example.test`, emailVerified: true, adultConfirmedAt: start, termsAcceptedAt: start, termsVersion: TERMS_VERSION });
    made.push(id);
    // Her slide went on an hour ago, and she was looked at once already: only what is new is taken from now on.
    await db.insert(sources).values({ userId: id, network: "youtube", accountKey, nameKey: `ppc${RUN}${name}`, isOn, startedAt: new Date(start.getTime() - HOUR), lookedAt: new Date(start.getTime() - HOUR), nextLookAt: new Date(start.getTime() + 24 * HOUR) });
    return id;
  }
  const sourceOf = async (userId: string) => (await db.select().from(sources).where(and(eq(sources.userId, userId), eq(sources.network, "youtube"))))[0];
  const keysOf = async (userId: string) => (await db.select({ itemKey: posts.itemKey }).from(posts).where(eq(posts.userId, userId))).map((post) => post.itemKey).sort();

  /** The pretend YouTube: each channel's public list. Empty until a check fills it. */
  const listedOf = new Map<string, Array<{ itemKey: string; title: string; publishedAt: Date }>>();
  const show = (accountKey: string, videos: Array<[number, Date]>) => listedOf.set(accountKey, videos.map(([n, publishedAt]) => ({ itemKey: video(n), title: `Video ${n}`, publishedAt })));
  const read: string[] = [];
  let listTrouble = false;
  /** Something that happens while the list is being read (a message arriving in the middle of a look). */
  let duringList: (() => Promise<unknown>) | null = null;
  const reader: YouTubeReader = {
    async list(accountKey) {
      // A channel this run did not make (another script left it in this database) cannot be read here: a list
      // without its videos would have its posts deleted.
      if (!accountKey.startsWith(`UC${RUN}`)) return { kind: "unavailable" };
      read.push(accountKey);
      if (duringList) await duringList();
      return listTrouble ? { kind: "unavailable" } : { kind: "listed", videos: listedOf.get(accountKey) ?? [] };
    },
  };
  /** The pretend hub: it writes down every sign-up it is sent. */
  const sent: URLSearchParams[] = [];
  let hubAnswer: number | null = 202;
  const hub = async (form: URLSearchParams) => {
    sent.push(form);
    return hubAnswer;
  };
  const sentFor = (accountKey: string) => sent.filter((form) => form.get("hub.topic") === U.topicFor(accountKey));
  const round = (at: Date) => runPostRound(at, { reader, hub });

  /** The hub asking back, at the address Connect gave it for a channel. */
  const askBack = (accountKey: string, more: Record<string, string> = {}, change: (address: URL) => void = () => undefined) => {
    const address = new URL(U.callbackFor(SITE, accountKey, secret));
    const all = { "hub.mode": "subscribe", "hub.topic": U.topicFor(accountKey), "hub.challenge": `words-${RUN}`, "hub.lease_seconds": "432000", ...more };
    for (const [name, value] of Object.entries(all)) address.searchParams.set(name, value);
    change(address);
    return route.GET(new Request(address));
  };
  /** A message from the hub about videos, signed (or not) for a channel's address. */
  const message = (toChannel: string, entries: Array<{ video: string; channel: string }>, signature: "right" | "wrong" | "none" = "right") => {
    const body = `<?xml version="1.0"?><feed xmlns:yt="http://www.youtube.com/xml/schemas/2015" xmlns="http://www.w3.org/2005/Atom">${entries
      .map((one) => `<entry><id>yt:video:${one.video}</id><yt:videoId>${one.video}</yt:videoId><yt:channelId>${one.channel}</yt:channelId><title>Not believed</title></entry>`)
      .join("")}</feed>`;
    const made = createHmac("sha1", signature === "wrong" ? "not the secret" : U.hubSecretFor(toChannel, secret)).update(body).digest("hex");
    return route.POST(new Request(U.callbackFor(SITE, toChannel, secret), { method: "POST", body, headers: signature === "none" ? {} : { "x-hub-signature": `sha1=${made}` } }));
  };

  try {
    await setSwitches({ postsNetworks: ["youtube"] });
    const anna = await host("anna", ANNA, true);
    const bea = await host("bea", BEA, false);
    let now = new Date(start.getTime() + MINUTE);

    // ---------------------------------------------------------------- signing up
    process.env.PUBLIC_APP_URL = "http://localhost:3000";
    let result = await round(now);
    check("on a developer's computer the hub is never asked", sent.length === 0 && result.signedUp === 0 && (await sourceOf(anna)).pushAskedAt === null);

    process.env.PUBLIC_APP_URL = SITE;
    result = await round(now);
    const form = sentFor(ANNA)[0];
    check("with a public address, the hub is asked once for a channel whose slide is on", sentFor(ANNA).length === 1 && result.signedUp >= 1, `${sentFor(ANNA).length} sent`);
    check(
      "the sign-up names her channel's list, Connect's address for her channel and her channel's secret",
      form?.get("hub.mode") === "subscribe" && form.get("hub.callback") === U.callbackFor(SITE, ANNA, secret) && form.get("hub.secret") === U.hubSecretFor(ANNA, secret) && form.get("hub.lease_seconds") === String(U.PUSH.leaseSeconds),
    );
    check("a channel whose slide is off is not signed up", sentFor(BEA).length === 0);
    check("that the hub was asked is written down, and nothing more yet", (await sourceOf(anna)).pushAskedAt?.getTime() === now.getTime() && (await sourceOf(anna)).pushUntil === null);
    await round(new Date(now.getTime() + 30 * MINUTE));
    check("the hub is not asked again within the hour", sentFor(ANNA).length === 1);

    // ---------------------------------------------------------------- the hub asking back
    let answer = await askBack(ANNA, {}, (address) => address.searchParams.set("k", "changed"));
    check("an address without Connect's own mark is not found", answer.status === 404);
    answer = await askBack(ANNA, { "hub.topic": U.topicFor(BEA) });
    check("a question about another channel than the address names is not found", answer.status === 404);
    answer = await askBack(BEA);
    check("a sign-up for a channel whose slide is off is not found", answer.status === 404 && (await sourceOf(bea)).pushUntil === null);
    answer = await askBack(NOBODY);
    check("a sign-up for a channel that is nobody's source is not found", answer.status === 404);
    answer = await askBack(ANNA, { "hub.mode": "unsubscribe" });
    check("an ending nobody asked for, for a channel that is on, is not found", answer.status === 404);
    await setSwitches({ postsNetworks: [] });
    answer = await askBack(ANNA);
    check("with the founder's switch off, a sign-up is not found", answer.status === 404 && (await sourceOf(anna)).pushUntil === null);
    await setSwitches({ postsNetworks: ["youtube"] });

    const asking = Date.now();
    answer = await askBack(ANNA);
    const until = (await sourceOf(anna)).pushUntil?.getTime() ?? 0;
    check("the sign-up Connect asked for is answered with the hub's own words", answer.status === 200 && (await answer.text()) === `words-${RUN}`);
    check("and the hub's five days are written down", Math.abs(until - (asking + 432000 * 1000)) < MINUTE, new Date(until).toISOString());
    answer = await askBack(BEA, { "hub.mode": "unsubscribe" });
    check("an ending for a channel whose slide is off is agreed to", answer.status === 200);

    // ---------------------------------------------------------------- messages
    const soon = new Date(start.getTime() + 2 * HOUR); // published after her slide went on
    const longAgo = new Date(start.getTime() - 48 * HOUR);

    answer = await message(ANNA, [{ video: video(1), channel: ANNA }], "wrong");
    check("a message with a wrong signature is received and not read", answer.status === 204 && (await sourceOf(anna)).hinted.length === 0);
    answer = await message(ANNA, [{ video: video(1), channel: ANNA }], "none");
    check("a message without a signature is received and not read", answer.status === 204 && (await sourceOf(anna)).hinted.length === 0);
    answer = await message(ANNA, [{ video: video(3), channel: BEA }]);
    check("a message at her address that names another channel's video leaves nothing", answer.status === 204 && (await sourceOf(anna)).hinted.length === 0);
    answer = await message(BEA, [{ video: video(3), channel: BEA }]);
    check("a message for a channel whose slide is off leaves nothing", answer.status === 204 && (await sourceOf(bea)).hinted.length === 0);

    const beforeMessage = Date.now();
    answer = await message(ANNA, [
      { video: video(1), channel: ANNA },
      { video: video(2), channel: ANNA },
    ]);
    let source = await sourceOf(anna);
    check("a signed message keeps the videos it names as hints", answer.status === 204 && [...source.hinted].sort().join() === [video(1), video(2)].join(), source.hinted.join());
    check("and her channel is due at the helper's next round", source.nextLookAt.getTime() <= Date.now() && source.nextLookAt.getTime() >= beforeMessage - 1000);
    check("nothing is a post before her list was read", (await keysOf(anna)).length === 0);

    // ---------------------------------------------------------------- the helper reads her list
    // The list shows her new video 1, and the old video 2, whose title she only changed.
    show(ANNA, [[1, soon], [2, longAgo]]);
    now = new Date(Date.now() + MINUTE);
    read.length = 0;
    result = await round(now);
    check("her list is read once at the next round", read.filter((accountKey) => accountKey === ANNA).length === 1, read.join());
    check("the one published after her slide went on is a post; the old one, whose title she only changed, is not", (await keysOf(anna)).join() === video(1), (await keysOf(anna)).join());
    source = await sourceOf(anna);
    check("the hints are done with", source.hinted.length === 0);
    check("while messages arrive, her list is read again only in an hour", source.nextLookAt.getTime() === now.getTime() + U.PUSH.lookEveryMinutes * MINUTE, `${(source.nextLookAt.getTime() - now.getTime()) / MINUTE} minutes`);

    // A message names a video that the list does not show yet.
    await message(ANNA, [{ video: video(4), channel: ANNA }]);
    now = new Date(now.getTime() + MINUTE);
    await round(now);
    source = await sourceOf(anna);
    check("a video a message named that the list does not show yet is no post, and the list is read once more in five minutes", (await keysOf(anna)).join() === video(1) && source.hinted.length === 0 && source.nextLookAt.getTime() === now.getTime() + 5 * MINUTE, `${(source.nextLookAt.getTime() - now.getTime()) / MINUTE} minutes`);
    show(ANNA, [[4, soon], [1, soon], [2, longAgo]]);
    now = new Date(now.getTime() + 5 * MINUTE);
    await round(now);
    source = await sourceOf(anna);
    check("five minutes later the list shows it: it is a post, and the list is read hourly again", (await keysOf(anna)).join() === [video(1), video(4)].join() && source.nextLookAt.getTime() === now.getTime() + U.PUSH.lookEveryMinutes * MINUTE, (await keysOf(anna)).join());

    // A video staff took down, named in a message and shown in her list.
    await db.insert(schema.postRefusals).values({ network: "youtube", itemKey: video(5), by: anna });
    show(ANNA, [[5, soon], [4, soon], [1, soon], [2, longAgo]]);
    await db.update(sources).set({ hinted: [video(5)], nextLookAt: now }).where(eq(sources.userId, anna));
    now = new Date(now.getTime() + MINUTE);
    await round(now);
    check("a video staff took down is not taken, whatever a message says", (await keysOf(anna)).join() === [video(1), video(4)].join(), (await keysOf(anna)).join());

    // ---------------------------------------------------------------- how often the list is read without a sign-up
    await setSourceOn(bea, "youtube", true, now);
    await db.update(sources).set({ pushAskedAt: now }).where(eq(sources.userId, bea));
    now = new Date(now.getTime() + MINUTE);
    await round(now);
    source = await sourceOf(bea);
    check("without a sign-up that is alive, a list is read again in 15 minutes", source.nextLookAt.getTime() === now.getTime() + 15 * MINUTE, `${(source.nextLookAt.getTime() - now.getTime()) / MINUTE} minutes`);

    // ---------------------------------------------------------------- renewing, and a hub that does not answer
    const sentBefore = sentFor(ANNA).length;
    await db.update(sources).set({ pushUntil: new Date(now.getTime() + 72 * HOUR), pushAskedAt: new Date(now.getTime() - 5 * HOUR) }).where(eq(sources.userId, anna));
    await round(now);
    check("a sign-up with days left is not renewed", sentFor(ANNA).length === sentBefore);
    await db.update(sources).set({ pushUntil: new Date(now.getTime() + 23 * HOUR) }).where(eq(sources.userId, anna));
    await round(now);
    check("a sign-up in its last day is renewed", sentFor(ANNA).length === sentBefore + 1);

    hubAnswer = null;
    show(ANNA, [[6, soon], [5, soon], [4, soon], [1, soon], [2, longAgo]]);
    await db.update(sources).set({ pushAskedAt: new Date(now.getTime() - 5 * HOUR), hinted: [video(6)], nextLookAt: now }).where(eq(sources.userId, anna));
    now = new Date(now.getTime() + MINUTE);
    result = await round(now);
    check("a hub that cannot be reached stops nothing: the round goes on and takes her new video", sentFor(ANNA).length === sentBefore + 2 && (await keysOf(anna)).join() === [video(1), video(4), video(6)].join(), (await keysOf(anna)).join());
    hubAnswer = 202;

    // ---------------------------------------------------------------- a list that cannot be read, and the queue
    show(ANNA, [[7, soon], [6, soon], [5, soon], [4, soon], [1, soon], [2, longAgo]]);
    await db.update(sources).set({ hinted: [video(7)], nextLookAt: now, failingSince: null }).where(eq(sources.userId, anna));
    const lookedBefore = (await sourceOf(anna)).lookedAt?.getTime();
    listTrouble = true;
    now = new Date(now.getTime() + MINUTE);
    await round(now);
    listTrouble = false;
    source = await sourceOf(anna);
    check("when her list cannot be read, nothing is taken and the hint is kept", !(await keysOf(anna)).includes(video(7)) && source.hinted.join() === video(7), (await keysOf(anna)).join());
    check("the look counts as one that failed, tried again in 15 minutes", source.failingSince?.getTime() === now.getTime() && source.lookedAt?.getTime() === lookedBefore && source.nextLookAt.getTime() === now.getTime() + 15 * MINUTE);
    now = new Date(now.getTime() + 15 * MINUTE);
    await round(now);
    source = await sourceOf(anna);
    check("the first list that can be read takes the video, and the failing is forgotten", (await keysOf(anna)).includes(video(7)) && source.hinted.length === 0 && source.failingSince === null);

    // A message that arrives while a look is failing: the channel stays due, the hint is not put off 15 minutes.
    await db.update(sources).set({ hinted: [], nextLookAt: now }).where(eq(sources.userId, anna));
    listTrouble = true;
    duringList = () => db.update(sources).set({ hinted: [video(8)] }).where(eq(sources.userId, anna));
    now = new Date(now.getTime() + MINUTE);
    await round(now);
    listTrouble = false;
    duringList = null;
    source = await sourceOf(anna);
    check("a message that arrives while her list cannot be read keeps her channel due: its video does not wait 15 minutes", source.nextLookAt.getTime() === now.getTime() && source.hinted.join() === video(8), `${(source.nextLookAt.getTime() - now.getTime()) / MINUTE} minutes, ${source.hinted.join()}`);
    // The same while a list is read without trouble.
    await db.update(sources).set({ hinted: [], nextLookAt: now, failingSince: null }).where(eq(sources.userId, anna));
    duringList = () => db.update(sources).set({ hinted: [video(8)] }).where(eq(sources.userId, anna));
    now = new Date(now.getTime() + MINUTE);
    await round(now);
    duringList = null;
    source = await sourceOf(anna);
    check("a message that arrives while her list is being read stays a hint, and her channel is due at once", source.nextLookAt.getTime() === now.getTime() && source.hinted.join() === video(8), `${(source.nextLookAt.getTime() - now.getTime()) / MINUTE} minutes, ${source.hinted.join()}`);
    await db.update(sources).set({ hinted: [], nextLookAt: new Date(now.getTime() + 15 * MINUTE) }).where(eq(sources.userId, anna));

    // The hour between two questions to the hub, to the minute.
    const sentSoFar = sentFor(ANNA).length;
    await db.update(sources).set({ pushUntil: new Date(now.getTime() + 23 * HOUR), pushAskedAt: new Date(now.getTime() - 60 * MINUTE) }).where(eq(sources.userId, anna));
    await round(now);
    check("exactly an hour after the hub was asked it is not asked again yet", sentFor(ANNA).length === sentSoFar);
    await db.update(sources).set({ pushAskedAt: new Date(now.getTime() - 61 * MINUTE) }).where(eq(sources.userId, anna));
    await round(now);
    check("a minute later it is", sentFor(ANNA).length === sentSoFar + 1);

    const longDue = new Date(Date.now() - 30 * MINUTE);
    await db.update(sources).set({ nextLookAt: longDue, hinted: [] }).where(eq(sources.userId, anna));
    await message(ANNA, [{ video: video(1), channel: ANNA }]);
    check("a message for a channel that was due already does not move it back in the queue", (await sourceOf(anna)).nextLookAt.getTime() === longDue.getTime());

    // ---------------------------------------------------------------- the slide forgets the hints
    await db.update(sources).set({ hinted: [video(2)] }).where(eq(sources.userId, anna));
    await setSourceOn(anna, "youtube", false, now);
    answer = await message(ANNA, [{ video: video(1), channel: ANNA }]);
    await setSourceOn(anna, "youtube", true, now);
    check("switching her slide off and on again forgets the hints, and a message while it was off left none", (await sourceOf(anna)).hinted.length === 0);
  } finally {
    // Only what this run made is removed, and the founder's switch and the site's address are put back.
    if (siteBefore === undefined) delete process.env.PUBLIC_APP_URL;
    else process.env.PUBLIC_APP_URL = siteBefore;
    await setSwitches({ postsNetworks: before.postsNetworks }).catch((error) => check("afterwards: the founder's switch for posts is put back", false, String(error)));
    if (made.length > 0) {
      const step = async (label: string, work: () => Promise<unknown>) => work().catch((error) => check(`afterwards: ${label}`, false, String(error).slice(0, 200)));
      await step("posts", () => db.delete(posts).where(inArray(posts.userId, made)));
      await step("sources", () => db.delete(sources).where(inArray(sources.userId, made)));
      await step("refusals", () => db.delete(schema.postRefusals).where(like(schema.postRefusals.itemKey, `${RUN}v%`)));
      await step("people", () => db.delete(schema.user).where(inArray(schema.user.id, made)));
    }
  }

  console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
