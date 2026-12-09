/**
 * Testing tool: a host's new YouTube videos shown as posts (plans/103-new-videos-as-posts.md, part 1), against a
 * database made for checking. YouTube is pretended: nothing here asks a network.
 *
 * What it proves. The plain rules: which videos are asked about, which are shown, held back or not taken, and the
 * addresses built from a video's number. Reading YouTube's two answers. With the founder's switch off: an account
 * confirmed now gets its slide switched off, nobody is asked, nothing is shown, nothing can be switched on. With it
 * on: an account confirmed now is on at once, from the channel's lasting number in the very answer that proved it;
 * the first look takes her newest six; a video that cannot be played elsewhere, is made for children, is for adults
 * only, has not started, or has a refused word in its title is held back; another channel's video and a private one
 * are not taken; a later look takes only what is new; a held video is asked about again after an hour and every
 * video after a day; a video that is gone is deleted; a changed title changes the post. "Hide" hides, only for her
 * own posts, and stays hidden through a later look. The founder's "Hide" takes a video down for good. A report from
 * a video names the host and blocks nobody. The slide switched off deletes her posts in the same step, and on again
 * starts afresh. Removing the account, typing another name, staff taking the account off and closing the account
 * each delete the source with its posts. An account confirmed earlier has to carry her code once more before
 * anything is read by its name; a channel that is another host's source already is refused. "You ask too often"
 * stops the round, and three days of failed looks are told. What could not be confirmed for 30 days is deleted.
 *
 * It sets the founder's switch for posts, so it only runs against a database made for checking (its name must end
 * in "_check"), never the shared test database. It makes its own people, removes what it made, and puts the switch
 * back as it was. No Stripe, no running app.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/posts-check.ts
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomUUID } from "node:crypto";
import { and, eq, inArray, like, or } from "drizzle-orm";
import { requireLocalDatabase } from "./local-only";

const RUN = randomUUID().replace(/-/g, "").slice(0, 8);
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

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

  const { db, schema } = await import("../src/db");
  const R = await import("../src/lib/posts/rules");
  const Y = await import("../src/lib/posts/youtube");
  const { runPostRound, failingSources } = await import("../src/lib/posts/jobs");
  const { setPostHidden, refusePost } = await import("../src/lib/posts/sources");
  const V = await import("../src/lib/posts/views");
  const { readYouTubeAnswer } = await import("../src/lib/profiles/bio-check");
  const P = await import("../src/lib/profiles/profiles");
  const { closeAccount } = await import("../src/lib/profiles/closing");
  const { switches, setSwitches } = await import("../src/lib/safety/switches");
  const { createReport } = await import("../src/lib/safety/reports");
  const { TERMS_VERSION } = await import("../src/lib/terms");

  const sources = schema.postSources;
  const posts = schema.networkPosts;
  const start = new Date();
  const made: string[] = [];
  const before = await switches();

  async function person(name: string) {
    const id = `pc-${RUN}-${name}`;
    await db.insert(schema.user).values({ id, name: `${name} ${RUN}`, email: `postscheck-${RUN}-${name}@example.test`, emailVerified: true, adultConfirmedAt: start, termsAcceptedAt: start, termsVersion: TERMS_VERSION, timeZone: "America/New_York" });
    made.push(id);
    return id;
  }
  async function host(name: string) {
    const id = await person(name);
    const handle = `pc${RUN}${name}`.toLowerCase();
    await db.insert(schema.hostProfiles).values({ userId: id, handle, handleKey: handle, displayName: `Host ${name}`, pricePer15Cents: 0, status: "approved", usConfirmedAt: start });
    // A second confirmed account, so that her YouTube account can be removed or replaced: an approved host keeps one.
    await db.insert(schema.socialAccounts).values({ userId: id, network: "instagram", nameTyped: `pc${RUN}${name}ig`, nameKey: `pc${RUN}${name}ig`, url: "https://example.test/ig", code: "KEEP", codeExpiresAt: new Date(start.getTime() + DAY), confirmedAt: start });
    return id;
  }
  const sourceOf = async (userId: string) => (await db.select().from(sources).where(and(eq(sources.userId, userId), eq(sources.network, "youtube"))))[0];
  const postsOf = async (userId: string) => db.select().from(posts).where(eq(posts.userId, userId));
  const stateOf = async (userId: string, n: number) => (await postsOf(userId)).find((post) => post.itemKey === video(n))?.state ?? "none";

  /** The pretend YouTube: what each channel lists, and what is known about each video. */
  type Known = { accountKey: string; title: string; publishedAt: Date; privacy?: string; embeddable?: boolean; madeForKids?: boolean; adultsOnly?: boolean; broadcast?: string };
  const listed = new Map<string, number[]>();
  const known = new Map<string, Known>();
  const asked = { list: [] as string[], facts: [] as string[][] };
  let listTrouble: "too_often" | "unavailable" | null = null;
  const reader: typeof Y.youtube = {
    async list(accountKey) {
      asked.list.push(accountKey);
      if (listTrouble) return { kind: listTrouble };
      const numbers = listed.get(accountKey);
      if (!numbers) return { kind: "no_account" };
      return { kind: "listed", videos: numbers.flatMap((n) => (known.has(video(n)) ? [{ itemKey: video(n), publishedAt: known.get(video(n))!.publishedAt }] : [])) };
    },
    async facts(itemKeys) {
      asked.facts.push([...itemKeys]);
      return {
        kind: "facts",
        videos: itemKeys.flatMap((itemKey) => {
          const one = known.get(itemKey);
          // A private video is not answered about at all.
          if (!one || one.privacy === "private") return [];
          return [{ itemKey, accountKey: one.accountKey, title: one.title, publishedAt: one.publishedAt, privacy: one.privacy ?? "public", embeddable: one.embeddable ?? true, madeForKids: one.madeForKids ?? false, adultsOnly: one.adultsOnly ?? false, broadcast: one.broadcast ?? "none" }];
        }),
      };
    },
  };
  const forget = () => {
    asked.list.length = 0;
    asked.facts.length = 0;
  };
  const round = (at: Date) => runPostRound(at, { reader });

  /** Adds a YouTube name to a host's profile and proves it with a pretend answer that carries the code. */
  async function confirmYouTube(userId: string, name: string, accountKey: string | undefined, at: Date) {
    await P.addSocialName(userId, "youtube", name);
    const [entry] = await db.select().from(schema.socialAccounts).where(and(eq(schema.socialAccounts.userId, userId), eq(schema.socialAccounts.network, "youtube")));
    return P.socialNameReady(userId, entry.id, {
      settings: { instagram: null, youtube: { key: "pretend" } },
      clock: () => at,
      read: async () => ({ kind: "bio", text: `hello ${entry.code}`, ...(accountKey ? { accountKey } : {}) }),
    });
  }

  try {
    // ---------------------------------------------------------------- the plain rules
    check("a saved list of networks is read strictly", R.readNetworks("youtube, tiktok ,youtube,x").join() === "youtube" && R.readNetworks(null).length === 0 && R.readNetworks("").length === 0);
    check("a video's addresses are built from its number", R.postAddress("youtube", "dQw4w9WgXcQ") === "https://www.youtube.com/watch?v=dQw4w9WgXcQ" && R.playerAddress("youtube", "dQw4w9WgXcQ")?.startsWith("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ") === true);
    check("a number of the wrong shape gives no address", R.postAddress("youtube", "../x") === null && R.playerAddress("youtube", "dQw4w9WgXcQ&x=1") === null && R.pictureAddresses("youtube", "a/b").length === 0);
    check("a picture is fetched from YouTube's picture server only", R.pictureAddresses("youtube", "dQw4w9WgXcQ").every((address) => new URL(address).hostname === "i.ytimg.com"));
    check("a long title is cut, a short one kept, line breaks become spaces", Array.from(R.cutWords("a".repeat(500))).length === R.POSTS.wordsMax && R.cutWords("  two\nlines ") === "two lines");
    const t0 = new Date("2026-12-01T12:00:00Z");
    const list = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ itemKey: `old${n}`, publishedAt: new Date(t0.getTime() - n * DAY) }));
    check("the first look takes her newest six", R.toTake(list, new Set(), new Set(), { startedAt: t0, firstLook: true }).join() === "old1,old2,old3,old4,old5,old6");
    check("a later look takes nothing that is older than the start", R.toTake(list, new Set(), new Set(), { startedAt: t0, firstLook: false }).length === 0);
    check("a later look takes what is new, and not what is kept or was taken down", R.toTake([{ itemKey: "new1", publishedAt: new Date(t0.getTime() + HOUR) }, { itemKey: "new2", publishedAt: new Date(t0.getTime() + 2 * HOUR) }, { itemKey: "new3", publishedAt: new Date(t0.getTime() + 3 * HOUR) }, ...list], new Set(["new1"]), new Set(["new2"]), { startedAt: t0, firstLook: false }).join() === "new3");
    const facts = { itemKey: "x", accountKey: "UCa", title: "Hello", publishedAt: t0, privacy: "public", embeddable: true, madeForKids: false, adultsOnly: false, broadcast: "none" };
    check("a public video of her own channel is hers; an unlisted one, or another channel's, is not", R.isHers(facts, { accountKey: "UCa" }) && !R.isHers({ ...facts, privacy: "unlisted" }, { accountKey: "UCa" }) && !R.isHers(facts, { accountKey: "UCb" }));
    const never = () => false;
    check("an ordinary video is shown; a broadcast that runs is shown too", R.stateFor(facts, never) === "shown" && R.stateFor({ ...facts, broadcast: "live" }, never) === "shown");
    check("held back: not playable elsewhere, adults only, made for children, not started, a refused word", [{ embeddable: false }, { adultsOnly: true }, { madeForKids: true }, { broadcast: "upcoming" }].every((change) => R.stateFor({ ...facts, ...change }, never) === "held") && R.stateFor(facts, () => true) === "held");
    check("what she hid stays hidden whatever the rules say", R.nextState("hidden", "shown") === "hidden" && R.nextState("held", "shown") === "shown" && R.nextState(null, "held") === "held");
    const many = Array.from({ length: 33 }, (_, n) => ({ id: `p${String(n).padStart(2, "0")}`, publishedAt: new Date(t0.getTime() - n * HOUR) }));
    check("more than thirty: the oldest leave", R.beyondKept(many).sort().join() === "p30,p31,p32");

    // ---------------------------------------------------------------- reading YouTube's answers
    const UC = "UCBR8-60-B28hp2BmDPdntcQ";
    const entry = (id: string, owner: string, at: string) => `<entry><id>yt:video:${id}</id><yt:videoId>${id}</yt:videoId><yt:channelId>${owner}</yt:channelId><title>T &amp; t</title><published>${at}</published></entry>`;
    const feed = `<?xml version="1.0"?><feed xmlns:yt="x"><yt:channelId>${UC.slice(2)}</yt:channelId><title>C</title>${entry("ixuNjxjSfmM", UC, "2026-12-08T17:00:28+00:00")}${entry("dpolCzpQ_bk", "UCxxxxxxxxxxxxxxxxxxxxxx", "2026-12-07T17:00:28+00:00")}${entry("bad id here", UC, "2026-12-06T17:00:28+00:00")}${entry("ixuNjxjSfmM", UC, "2026-12-08T17:00:28+00:00")}</feed>`;
    const read = Y.readListAnswer(200, feed, UC);
    check("the channel's list: only its own videos, each once, with a number of the right shape", read.kind === "listed" && read.videos.length === 1 && read.videos[0].itemKey === "ixuNjxjSfmM" && read.videos[0].publishedAt.toISOString() === "2026-12-08T17:00:28.000Z");
    check("a list that names another channel is not used", Y.readListAnswer(200, feed, "UCyyyyyyyyyyyyyyyyyyyyyy").kind === "unavailable");
    check("no such channel, asked too often, and anything else are told apart", Y.readListAnswer(404, "", UC).kind === "no_account" && Y.readListAnswer(429, "", UC).kind === "too_often" && Y.readListAnswer(500, "", UC).kind === "unavailable" && Y.readListAnswer(200, "<html>", UC).kind === "unavailable");
    const item = (id: string, over: Record<string, unknown> = {}) => ({ id, snippet: { channelId: UC, title: "A title", publishedAt: "2026-12-08T17:00:28Z", liveBroadcastContent: "none" }, status: { privacyStatus: "public", embeddable: true, madeForKids: false }, contentDetails: {}, ...over });
    const body = JSON.stringify({ kind: "youtube#videoListResponse", items: [item("ixuNjxjSfmM"), item("dpolCzpQ_bk", { contentDetails: { contentRating: { ytRating: "ytAgeRestricted" } } }), item("notAskedFor1"), item("aaaaaaaaaaa", { status: { privacyStatus: "public" } }), item("bbbbbbbbbbb", { status: { privacyStatus: "public", embeddable: true } })] });
    const told = Y.readFactsAnswer(body, ["ixuNjxjSfmM", "dpolCzpQ_bk", "aaaaaaaaaaa", "bbbbbbbbbbb"]);
    check("the answer about videos: only what was asked, and nothing that lacks what the rules need", told.kind === "facts" && told.videos.map((one) => one.itemKey).join() === "ixuNjxjSfmM,dpolCzpQ_bk,bbbbbbbbbbb");
    check("adults only is read; a video that does not say whether it is for children counts as for children", told.kind === "facts" && told.videos[1].adultsOnly && !told.videos[0].adultsOnly && told.videos[2].madeForKids && !told.videos[0].madeForKids);
    check("our own key refused, and asked too often, are told apart", Y.readFactsAnswer(JSON.stringify({ error: { code: 403, errors: [{ reason: "quotaExceeded" }] } }), []).kind === "too_often" && Y.readFactsAnswer(JSON.stringify({ error: { code: 400, details: [{ reason: "API_KEY_INVALID" }] } }), []).kind === "refused" && Y.readFactsAnswer("nonsense", []).kind === "unavailable");
    const bio = readYouTubeAnswer(JSON.stringify({ kind: "youtube#channelListResponse", items: [{ id: UC, snippet: { customUrl: "@youtube", description: "d" } }] }), "youtube");
    const bioNoNumber = readYouTubeAnswer(JSON.stringify({ kind: "youtube#channelListResponse", items: [{ id: "nonsense", snippet: { customUrl: "@youtube", description: "d" } }] }), "youtube");
    check("the answer that proves a channel also gives its lasting number, and only one of the right shape", bio.kind === "bio" && bio.accountKey === UC && bioNoNumber.kind === "bio" && bioNoNumber.accountKey === undefined);

    // ---------------------------------------------------------------- the founder's switch off
    const anna = await host("anna");
    const ben = await host("ben");
    const sam = await person("sam");
    const staff = await person("staff");
    const annaChannel = channel("anna");
    const benChannel = channel("ben");
    const day0 = new Date(start.getTime() - 2 * DAY);

    await setSwitches({ postsNetworks: [] });
    const whileOff = await confirmYouTube(anna, `pc${RUN}anna`, annaChannel, day0);
    const offSource = await sourceOf(anna);
    check("switch off: her account is confirmed, and its source is kept switched off", whileOff.outcome === "confirmed" && offSource?.isOn === false && offSource.accountKey === annaChannel);
    check("switch off: the slide cannot be switched on", (await P.switchVideos(anna, "youtube", true)).outcome === "gone" && (await sourceOf(anna))?.isOn === false);
    for (let n = 1; n <= 8; n++) known.set(video(n), { accountKey: annaChannel, title: `Video ${n}`, publishedAt: new Date(day0.getTime() - n * DAY) });
    listed.set(annaChannel, [1, 2, 3, 4, 5, 6, 7, 8]);
    await db.update(sources).set({ isOn: true }).where(eq(sources.userId, anna));
    await round(day0);
    check("switch off: nobody is asked, even for a source that is on", asked.list.length === 0 && asked.facts.length === 0);
    await db.update(sources).set({ isOn: false }).where(eq(sources.userId, anna));

    // ---------------------------------------------------------------- switched on
    await setSwitches({ postsNetworks: ["youtube"] });
    check("the switch is read back", (await switches()).postsNetworks.join() === "youtube");
    check("switched on by her: no new proof is needed for a channel whose number is kept", (await P.switchVideos(anna, "youtube", true, { clock: () => day0 })).outcome === "on" && (await sourceOf(anna))?.isOn === true);

    // Of her newest six: 2 cannot be played elsewhere, 3 is made for children, 4 is another channel's, 5 is private, 6 has a refused word.
    known.get(video(2))!.embeddable = false;
    known.get(video(3))!.madeForKids = true;
    known.get(video(4))!.accountKey = benChannel;
    known.get(video(5))!.privacy = "private";
    known.get(video(6))!.title = "jiz video";
    const { hasNotAllowedWord } = await import("../src/lib/conversations/filter");
    check("(the word used below is one the filter refuses)", hasNotAllowedWord("jiz video"));
    forget();
    const first = await round(day0);
    check("the first look asks about her newest six, in one request", asked.list.join() === annaChannel && asked.facts.length === 1 && [...asked.facts[0]].sort().join() === [1, 2, 3, 4, 5, 6].map(video).join(), JSON.stringify(first));
    check("one is shown, three are held back, another channel's and a private one are not taken", (await stateOf(anna, 1)) === "shown" && (await stateOf(anna, 2)) === "held" && (await stateOf(anna, 3)) === "held" && (await stateOf(anna, 4)) === "none" && (await stateOf(anna, 5)) === "none" && (await stateOf(anna, 6)) === "held" && (await postsOf(anna)).length === 4);
    check("her page shows the one, with addresses built from its number", (await V.postsOfHost(anna)).map((post) => post.address).join() === `https://www.youtube.com/watch?v=${video(1)}`);
    forget();
    await round(new Date(day0.getTime() + 5 * MINUTE));
    check("five minutes later it is not her turn", asked.list.length === 0);

    // A new video, and a broadcast that has not started.
    known.set(video(20), { accountKey: annaChannel, title: "Brand new", publishedAt: new Date(day0.getTime() + 10 * MINUTE) });
    known.set(video(21), { accountKey: annaChannel, title: "Going live", publishedAt: new Date(day0.getTime() + 11 * MINUTE), broadcast: "upcoming" });
    listed.set(annaChannel, [21, 20, 1, 2, 3, 4, 5, 6, 7, 8]);
    forget();
    await round(new Date(day0.getTime() + 16 * MINUTE));
    check("a later look asks only about what is new", asked.facts.length === 1 && [...asked.facts[0]].sort().join() === [video(20), video(21)].sort().join(), JSON.stringify(asked.facts));
    check("the new video is shown, the broadcast waits", (await stateOf(anna, 20)) === "shown" && (await stateOf(anna, 21)) === "held");

    // An hour on: the broadcast has started, and she allowed video 2 on other sites.
    known.get(video(21))!.broadcast = "live";
    known.get(video(2))!.embeddable = true;
    listed.set(annaChannel, []);
    forget();
    await round(new Date(day0.getTime() + 80 * MINUTE));
    check("after an hour the held videos are asked about again, and only they", asked.facts.length === 1 && [...asked.facts[0]].sort().join() === [video(2), video(3), video(6), video(21)].sort().join(), JSON.stringify(asked.facts));
    check("what is allowed now is shown; the rest stays held", (await stateOf(anna, 21)) === "shown" && (await stateOf(anna, 2)) === "shown" && (await stateOf(anna, 3)) === "held" && (await stateOf(anna, 6)) === "held");

    // "Hide" and "Show again".
    const idOf = async (n: number) => (await postsOf(anna)).find((post) => post.itemKey === video(n))!.id;
    await setPostHidden(ben, await idOf(20), true);
    check("another host cannot hide her post", (await stateOf(anna, 20)) === "shown");
    await setPostHidden(anna, await idOf(20), true);
    await setPostHidden(anna, await idOf(3), false);
    check("she hides one; a held one is not shown by \"Show again\"", (await stateOf(anna, 20)) === "hidden" && (await stateOf(anna, 3)) === "held");
    check("everyone else no longer sees it, she does", !(await V.postsOfHost(anna)).some((post) => post.id.length > 0 && post.address.endsWith(video(20))) && (await V.postsOfHost(anna, { own: true })).some((post) => post.hidden && post.address.endsWith(video(20))));
    check("a hidden post cannot be reported or opened by address, its picture can still be fetched for her", (await V.openPost(await idOf(20))) === null && (await V.pictureOf(await idOf(20)))?.itemKey === video(20) && (await V.pictureOf(await idOf(3))) === null);

    // A day on: 1 is gone at YouTube, 2 has a new title, 20 is still hidden.
    known.delete(video(1));
    known.get(video(2))!.title = "A better title";
    forget();
    const dayOn = new Date(day0.getTime() + 26 * HOUR);
    const again = await round(dayOn);
    check("after a day every kept video is asked about again", asked.facts.length === 1 && asked.facts[0].length === 6, JSON.stringify(again));
    check("the one that is gone is deleted, the title is changed, the hidden one stays hidden", (await stateOf(anna, 1)) === "none" && (await postsOf(anna)).find((post) => post.itemKey === video(2))?.words === "A better title" && (await stateOf(anna, 20)) === "hidden");
    await setPostHidden(anna, await idOf(20), false, dayOn);
    const shownAgain = (await postsOf(anna)).find((post) => post.itemKey === video(20))!;
    check("\"Show again\" shows it again, and marks it for a fresh look by the next round", shownAgain.state === "shown" && shownAgain.checkedAt.getTime() < dayOn.getTime() - 24 * HOUR);
    known.get(video(20))!.madeForKids = true;
    forget();
    await round(new Date(dayOn.getTime() + MINUTE));
    check("a video shown again that a rule now keeps back is held within a minute", (await stateOf(anna, 20)) === "held" && asked.facts.length === 1 && asked.facts[0].join() === video(20), JSON.stringify(asked.facts));
    known.get(video(20))!.madeForKids = false;
    forget();
    await round(new Date(dayOn.getTime() + 62 * MINUTE));
    check("and shown once the rule no longer holds", (await stateOf(anna, 20)) === "shown");

    // A paused host, and a block.
    await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, anna));
    check("while her account is paused nothing of hers is shown, opened or handed on", (await V.postsOfHost(anna)).length === 0 && (await V.postsOfHost(anna, { own: true })).length === 0 && (await V.openPost(await idOf(20))) === null && (await V.pictureOf(await idOf(20))) === null);
    await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, anna));
    await db.insert(schema.blocks).values({ blockerId: anna, blockedId: sam });
    check("a person she blocked cannot open or report her post by a saved address", (await V.openPost(await idOf(20), sam)) === null && (await V.openPost(await idOf(20), ben)) !== null && (await V.openPost(await idOf(20), anna)) !== null);
    await db.delete(schema.blocks).where(eq(schema.blocks.blockerId, anna));

    // The home feed (part 2).
    const feedAt = new Date(dayOn.getTime() + 63 * MINUTE);
    const nobodyNow = new Set<string>();
    const shownNow = (await postsOf(anna)).filter((post) => post.state === "shown").sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());
    check("a person who follows nobody has no feed", (await V.feedFor(sam, feedAt, nobodyNow)).cards.length === 0);
    await db.insert(schema.follows).values({ followerId: sam, hostId: anna, how: "self" });
    const homeFeed = await V.feedFor(sam, feedAt, nobodyNow);
    check(
      "a follower's feed holds her shown posts, newest first, each with her name, her page and a price; no held and no hidden one",
      shownNow.length >= 3 && homeFeed.cards.map((card) => card.post.id).join() === shownNow.map((post) => post.id).join() && homeFeed.rest.length === 0 && homeFeed.cards.every((card) => card.host.id === anna && card.host.handle.length > 0 && card.host.price === "Free calls" && !card.host.available),
      JSON.stringify(homeFeed.cards.map((card) => card.post.words)),
    );
    check("a host who is available now is marked so on her cards", (await V.feedFor(sam, feedAt, new Set([anna]))).cards.every((card) => card.host.available));
    const wanted = [shownNow[1].id, shownNow[0].id];
    const next = await V.feedCards(sam, [...wanted, "not-a-number", "-".repeat(36), await idOf(3)], feedAt, nobodyNow);
    check("letters that are no post's number are never asked of the database", (await V.pictureOf("-".repeat(36))) === null && (await V.openPost("-".repeat(36))) === null);
    check("the feed names the hosts whose posts the person may see now", homeFeed.hosts.map((host) => host.id).join() === anna);
    check("the next cards come by their numbers, in the order asked, and a held post is not among them", next.map((card) => card.post.id).join() === wanted.join());
    check("nobody gets a card of a host they do not follow by asking for its number", (await V.feedCards(ben, wanted, feedAt, nobodyNow)).length === 0 && (await V.feedCards(staff, wanted, feedAt, nobodyNow)).length === 0);
    check("posts older than 30 days are not in the feed", (await V.feedFor(sam, new Date(shownNow[0].publishedAt.getTime() + 31 * DAY), nobodyNow)).cards.length === 0);
    await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, anna));
    check("a paused host's posts leave the feed", (await V.feedFor(sam, feedAt, nobodyNow)).cards.length === 0 && (await V.feedCards(sam, wanted, feedAt, nobodyNow)).length === 0);
    await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, anna));
    await db.update(schema.hostProfiles).set({ hidden: true }).where(eq(schema.hostProfiles.userId, anna));
    check("a host who hid her page has no posts in the feed", (await V.feedFor(sam, feedAt, nobodyNow)).cards.length === 0);
    await db.update(schema.hostProfiles).set({ hidden: false }).where(eq(schema.hostProfiles.userId, anna));
    await db.insert(schema.blocks).values({ blockerId: sam, blockedId: anna });
    check("with a block between the two, either way, the feed has nothing of hers", (await V.feedFor(sam, feedAt, nobodyNow)).cards.length === 0 && (await V.feedFor(sam, feedAt, nobodyNow)).hosts.length === 0 && (await V.feedCards(sam, wanted, feedAt, nobodyNow)).length === 0);
    await db.delete(schema.blocks).where(eq(schema.blocks.blockerId, sam));
    await setSwitches({ postsNetworks: [] });
    check("with the founder's switch off the feed is empty", (await V.feedFor(sam, feedAt, nobodyNow)).cards.length === 0 && (await V.feedCards(sam, wanted, feedAt, nobodyNow)).length === 0);
    await setSwitches({ postsNetworks: ["youtube"] });
    await db.update(schema.follows).set({ unfollowedAt: new Date() }).where(and(eq(schema.follows.followerId, sam), eq(schema.follows.hostId, anna)));
    check("after \"Unfollow\" her posts leave the feed", (await V.feedFor(sam, feedAt, nobodyNow)).cards.length === 0 && (await V.feedCards(sam, wanted, feedAt, nobodyNow)).length === 0);
    await db.delete(schema.follows).where(eq(schema.follows.followerId, sam));

    // Suggested posts in the feed (part 7, C15). Anna is one of Sam's suggested hosts of the day; he does not follow her.
    const { suggestionDay } = await import("../src/lib/suggestions/rules");
    const { hideSuggestion } = await import("../src/lib/suggestions/suggestions");
    const today = suggestionDay(feedAt);
    // Only a host with an open time is in the row of suggested hosts: she is open all week.
    await db.insert(schema.hostCalendars).values({ userId: anna, timeZone: "America/New_York", lengths: "15,30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 4, breakMinutes: 5 }).onConflictDoNothing();
    await db.insert(schema.suggestionDays).values({ viewerId: sam, day: today, ruleVersion: 4, madeAt: feedAt });
    await db.insert(schema.suggestionShows).values({ viewerId: sam, day: today, place: 1, hostId: anna, kept: false });
    const { suggestedToday } = await import("../src/lib/suggestions/suggestions");
    check("a suggested host with no open time is not in the row, so her card does not come by its number either", (await suggestedToday(sam, feedAt)).length === 0 && (await V.feedCards(sam, [shownNow[0].id], feedAt, nobodyNow)).length === 0);
    await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId: anna, weekday, startMinute: 0, endMinute: 1440 })));
    check("she is in his suggested hosts of the day", (await suggestedToday(sam, feedAt)).join() === anna, JSON.stringify(await suggestedToday(sam, feedAt)));
    let withSuggested = await V.feedFor(sam, feedAt, nobodyNow, [anna]);
    check(
      "a person who follows nobody sees the newest post of each suggested host, marked as suggested",
      withSuggested.cards.length === 1 && withSuggested.cards[0].post.id === shownNow[0].id && withSuggested.cards[0].suggested && withSuggested.hosts.map((host) => host.id).join() === anna,
      JSON.stringify(withSuggested.cards.map((card) => [card.post.words, card.suggested])),
    );
    check("its card comes by its number too, marked the same", (await V.feedCards(sam, [shownNow[0].id], feedAt, nobodyNow)).map((card) => card.suggested).join() === "true");
    check("an older video of a suggested host never comes, by its number either", (await V.feedCards(sam, [shownNow[1].id, shownNow[2].id], feedAt, nobodyNow)).length === 0);
    check("someone she is not suggested to still gets nothing of hers", (await V.feedFor(ben, feedAt, nobodyNow)).cards.length === 0 && (await V.feedCards(ben, [shownNow[0].id], feedAt, nobodyNow)).length === 0);
    await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, sam));
    check("a paused person is shown no suggestions, so no card of hers comes by its number", (await suggestedToday(sam, feedAt)).length === 0 && (await V.feedCards(sam, [shownNow[0].id], feedAt, nobodyNow)).length === 0);
    await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, sam));
    check("without a suggested host the person's feed has no post of hers", (await V.feedFor(sam, feedAt, nobodyNow, [])).cards.length === 0);
    check("on another day she is not suggested, and her card no longer comes by its number", (await suggestedToday(sam, new Date(feedAt.getTime() + 2 * DAY))).length === 0 && (await V.feedCards(sam, [shownNow[0].id], new Date(feedAt.getTime() + 2 * DAY), nobodyNow)).length === 0);
    // Olga, whom Sam follows, has five new videos: one suggested post comes after every four of hers.
    const olga = await host("olga");
    const [olgaSource] = await db.insert(sources).values({ userId: olga, network: "youtube", accountKey: channel("olga"), nameKey: `pc${RUN}olga`, isOn: true, startedAt: start, lookedAt: feedAt, nextLookAt: new Date(feedAt.getTime() + DAY) }).returning();
    await db.insert(posts).values([1, 2, 3, 4, 5].map((n) => ({ sourceId: olgaSource.id, userId: olga, network: "youtube", itemKey: video(80 + n), words: `Olga ${n}`, publishedAt: new Date(feedAt.getTime() - n * HOUR), state: "shown", checkedAt: feedAt })));
    await db.insert(schema.follows).values({ followerId: sam, hostId: olga, how: "self" });
    withSuggested = await V.feedFor(sam, feedAt, nobodyNow, [anna]);
    check(
      "among the posts of a host he follows, the suggested post is the fifth card, and only that one is marked",
      withSuggested.cards.map((card) => card.post.words).join() === ["Olga 1", "Olga 2", "Olga 3", "Olga 4", withSuggested.cards[4]?.post.words, "Olga 5"].join() && withSuggested.cards[4]?.host.id === anna && withSuggested.cards.map((card) => card.suggested).join() === "false,false,false,false,true,false",
      JSON.stringify(withSuggested.cards.map((card) => [card.post.words, card.suggested])),
    );
    check("the feed names both hosts", withSuggested.hosts.map((host) => host.id).sort().join() === [anna, olga].sort().join());
    const [annaProfile] = await db.select({ handle: schema.hostProfiles.handle }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, anna));
    await hideSuggestion(sam, annaProfile.handle, feedAt);
    withSuggested = await V.feedFor(sam, feedAt, nobodyNow, await suggestedToday(sam, feedAt));
    check("the X on a suggested host takes her post out of the feed as well", (await suggestedToday(sam, feedAt)).length === 0 && withSuggested.cards.length === 5 && withSuggested.cards.every((card) => card.host.id === olga && !card.suggested) && (await V.feedCards(sam, [shownNow[0].id], feedAt, nobodyNow)).length === 0);
    await db.delete(schema.suggestionHides).where(eq(schema.suggestionHides.viewerId, sam));
    await db.delete(schema.suggestionDays).where(eq(schema.suggestionDays.viewerId, sam));
    await db.delete(schema.suggestionShows).where(eq(schema.suggestionShows.viewerId, sam));
    await db.delete(schema.follows).where(eq(schema.follows.followerId, sam));

    // A report from a video.
    const open = await V.openPost(await idOf(20));
    check("a shown post on an open page can be opened by its number, with its host", open?.hostId === anna && open.post.words === "Brand new");
    const report = await createReport({ reporterId: sam, context: "video", contextId: await idOf(20), reason: "other", text: "check", now: new Date() });
    const [saved] = await db.select().from(schema.reports).where(eq(schema.reports.reference, report.reference));
    const blocksNow = await db.select().from(schema.blocks).where(eq(schema.blocks.blockerId, sam));
    check("a report from a video names its host, keeps which video it was, and blocks nobody", saved.reportedId === anna && saved.context === "video" && JSON.parse(saved.snapshot).video?.number === video(20) && report.block === "none" && blocksNow.length === 0);
    await db.update(schema.hostProfiles).set({ hidden: true }).where(eq(schema.hostProfiles.userId, anna));
    check("on a page she hid, no post can be opened or reported", (await V.openPost(await idOf(20))) === null);
    await db.update(schema.hostProfiles).set({ hidden: false }).where(eq(schema.hostProfiles.userId, anna));

    // The founder's "Hide".
    const taken = await refusePost(await idOf(21), staff);
    check("staff take a video down: its post is gone and its number is written down", taken?.itemKey === video(21) && (await stateOf(anna, 21)) === "none" && (await db.select().from(schema.postRefusals).where(eq(schema.postRefusals.itemKey, video(21)))).length === 1);
    listed.set(annaChannel, [21, 20]);
    forget();
    await round(new Date(dayOn.getTime() + 90 * MINUTE));
    check("a video that was taken down is never asked about or taken again", asked.list.length === 1 && asked.facts.length === 0 && (await stateOf(anna, 21)) === "none");

    // The slide off and on.
    check("the slide off deletes her posts in the same step and keeps the source, switched off", (await P.switchVideos(anna, "youtube", false)).outcome === "off" && (await postsOf(anna)).length === 0 && (await sourceOf(anna))?.isOn === false);
    forget();
    await round(new Date(dayOn.getTime() + 2 * HOUR));
    check("while it is off, her channel is not read", asked.list.length === 0);
    check("with the founder's switch on and her slide off, nothing of hers is shown", (await V.postsOfHost(anna)).length === 0);
    const backOn = new Date(dayOn.getTime() + 3 * HOUR);
    check("the slide on again", (await P.switchVideos(anna, "youtube", true, { clock: () => backOn })).outcome === "on");
    listed.set(annaChannel, [21, 20, 2, 3]);
    forget();
    await round(backOn);
    check("it starts afresh: her newest are taken again, but not the one that was taken down", (await stateOf(anna, 20)) === "shown" && (await stateOf(anna, 2)) === "shown" && (await stateOf(anna, 3)) === "held" && (await stateOf(anna, 21)) === "none");

    // The founder's switch off again: nothing is shown, the lines stay.
    await setSwitches({ postsNetworks: [] });
    check("the founder's switch off: nothing is shown, no picture is handed on, and the lines are kept", (await V.postsOfHost(anna, { own: true })).length === 0 && (await V.pictureOf(await idOf(20))) === null && (await postsOf(anna)).length === 3);
    await setSwitches({ postsNetworks: ["youtube"] });

    // ---------------------------------------------------------------- "you ask too often", and failing
    const benAt = new Date(backOn.getTime() + HOUR);
    const benConfirmed = await confirmYouTube(ben, `pc${RUN}ben`, benChannel, benAt);
    check("confirmed with the switch on: her slide is on from that moment", benConfirmed.outcome === "confirmed" && (await sourceOf(ben))?.isOn === true && (await V.slidesOf(ben)).get("youtube")?.on === true);
    known.set(video(30), { accountKey: benChannel, title: "Ben one", publishedAt: new Date(benAt.getTime() - DAY) });
    listed.set(benChannel, [30]);
    listTrouble = "too_often";
    forget();
    await round(new Date(benAt.getTime() + HOUR));
    check("\"you ask too often\" stops the round at the first source", asked.list.length === 1);
    listTrouble = "unavailable";
    forget();
    const failAt = new Date(benAt.getTime() + 3 * HOUR);
    await round(failAt);
    check("a look that fails is written down for each source", asked.list.length === 2 && (await sourceOf(ben))?.failingSince?.getTime() === failAt.getTime());
    check("it is told after three days, not before", (await failingSources(new Date(failAt.getTime() + DAY), ben)).length === 0 && (await failingSources(new Date(failAt.getTime() + 3 * DAY + MINUTE), ben)).length === 1);
    listTrouble = null;
    await round(new Date(failAt.getTime() + HOUR));
    check("the first look that works clears it, and takes his video", (await sourceOf(ben))?.failingSince === null && (await postsOf(ben)).length === 1);

    // ---------------------------------------------------------------- the account changes
    const [annaEntry] = await db.select().from(schema.socialAccounts).where(and(eq(schema.socialAccounts.userId, anna), eq(schema.socialAccounts.network, "youtube")));
    await P.removeSocialName(anna, annaEntry.id);
    check("she removes the account: the source and its posts are gone in the same step", (await sourceOf(anna)) === undefined && (await postsOf(anna)).length === 0);

    await P.addSocialName(ben, "youtube", `pc${RUN}benother`);
    check("he types another name: the source and its posts are gone in the same step", (await sourceOf(ben)) === undefined && (await postsOf(ben)).length === 0);

    // An account confirmed before Connect kept a channel's number: by its name alone nothing is ever read.
    const carl = await host("carl");
    await db.insert(schema.socialAccounts).values({ userId: carl, network: "youtube", nameTyped: `pc${RUN}carl`, nameKey: `pc${RUN}carl`, url: "https://example.test/yt", code: "CARLCODE", codeExpiresAt: new Date(start.getTime() - DAY), confirmedAt: new Date(start.getTime() - 30 * DAY) });
    const carlChannel = channel("carl");
    let clock = new Date();
    const without = await P.switchVideos(carl, "youtube", true, { clock: () => clock, read: async () => ({ kind: "bio", text: "no code here", accountKey: carlChannel }) });
    check("an earlier account without her code in the description: nothing is opened, and she is told the code", without.outcome === "not_found" && without.code === "CARLCODE" && (await sourceOf(carl)) === undefined);
    const tooSoon = await P.switchVideos(carl, "youtube", true, { clock: () => clock, read: async () => ({ kind: "bio", text: "CARLCODE", accountKey: carlChannel }) });
    check("a second try at once is refused, like every check of a bio", tooSoon.outcome === "too_soon" && (await sourceOf(carl)) === undefined);
    clock = new Date(clock.getTime() + MINUTE);
    const noNumber = await P.switchVideos(carl, "youtube", true, { clock: () => clock, read: async () => ({ kind: "bio", text: "carlcode" }) });
    check("an answer with the code and no usable number opens nothing", noNumber.outcome === "unavailable" && (await sourceOf(carl)) === undefined);
    clock = new Date(clock.getTime() + MINUTE);
    const withCode = await P.switchVideos(carl, "youtube", true, { clock: () => clock, read: async () => ({ kind: "bio", text: "my code: carlcode", accountKey: carlChannel }) });
    check("with her code there, the source is opened from that answer's number, switched on", withCode.outcome === "on" && (await sourceOf(carl))?.accountKey === carlChannel && (await sourceOf(carl))?.isOn === true);

    // The same channel for a second host.
    const dora = await host("dora");
    await db.insert(schema.socialAccounts).values({ userId: dora, network: "youtube", nameTyped: `pc${RUN}dora`, nameKey: `pc${RUN}dora`, url: "https://example.test/yt", code: "DORACODE", codeExpiresAt: new Date(start.getTime() - DAY), confirmedAt: new Date(start.getTime() - 30 * DAY) });
    const second = await P.switchVideos(dora, "youtube", true, { read: async () => ({ kind: "bio", text: "DORACODE", accountKey: carlChannel }) });
    check("a channel that is another host's source already is refused", second.outcome === "taken" && (await sourceOf(dora)) === undefined && (await sourceOf(carl))?.accountKey === carlChannel);

    // Staff take the account off; and the account is closed.
    known.set(video(40), { accountKey: carlChannel, title: "Carl one", publishedAt: new Date(clock.getTime() - DAY) });
    listed.set(carlChannel, [40]);
    await round(new Date(clock.getTime() + MINUTE));
    check("(Carl has a post now)", (await postsOf(carl)).length === 1);
    const [carlEntry] = await db.select().from(schema.socialAccounts).where(and(eq(schema.socialAccounts.userId, carl), eq(schema.socialAccounts.network, "youtube")));
    await P.takeAccountOff({ id: carlEntry.id, nameKey: carlEntry.nameKey, by: staff });
    check("staff take the account off: the source and its posts are gone in the same step", (await sourceOf(carl)) === undefined && (await postsOf(carl)).length === 0);

    const erin = await host("erin");
    const erinChannel = channel("erin");
    const erinConfirmed = await confirmYouTube(erin, `pc${RUN}erin`, erinChannel, new Date());
    known.set(video(50), { accountKey: erinChannel, title: "Erin one", publishedAt: new Date(Date.now() - DAY) });
    listed.set(erinChannel, [50]);
    await round(new Date(Date.now() + MINUTE));
    check("(Erin has a post now)", erinConfirmed.outcome === "confirmed" && (await postsOf(erin)).length === 1);
    // What could not be confirmed for 30 days is deleted, whatever the switches say.
    const frank = await host("frank");
    const frankChannel = channel("frank");
    await confirmYouTube(frank, `pc${RUN}frank`, frankChannel, new Date());
    const frankSource = await sourceOf(frank);
    await db.insert(posts).values([
      { sourceId: frankSource.id, userId: frank, network: "youtube", itemKey: video(60), words: "Old", publishedAt: new Date(Date.now() - 40 * DAY), state: "shown", checkedAt: new Date(Date.now() - 31 * DAY) },
      { sourceId: frankSource.id, userId: frank, network: "youtube", itemKey: video(61), words: "Recent", publishedAt: new Date(Date.now() - 39 * DAY), state: "shown", checkedAt: new Date(Date.now() - 29 * DAY) },
    ]);
    await setSwitches({ postsNetworks: [] });
    forget();
    await round(new Date());
    check("not confirmed for 30 days: deleted, with the founder's switch off and nobody asked", (await postsOf(frank)).map((post) => post.itemKey).join() === video(61) && asked.list.length === 0 && asked.facts.length === 0);
    await setSwitches({ postsNetworks: ["youtube"] });

    await closeAccount({ userId: erin, by: staff, byOwner: false });
    check("the account is closed: her sources and posts are deleted at once", (await sourceOf(erin)) === undefined && (await postsOf(erin)).length === 0);
  } finally {
    // Only what this run made is removed, and the founder's switch is put back.
    await setSwitches({ postsNetworks: before.postsNetworks }).catch((error) => check("afterwards: the founder's switch for posts is put back", false, String(error)));
    const ids = made;
    if (ids.length > 0) {
      const step = async (label: string, work: () => Promise<unknown>) => work().catch((error) => check(`afterwards: ${label}`, false, String(error).slice(0, 200)));
      await step("posts", () => db.delete(posts).where(inArray(posts.userId, ids)));
      await step("sources", () => db.delete(sources).where(inArray(sources.userId, ids)));
      await step("refusals", () => db.delete(schema.postRefusals).where(like(schema.postRefusals.itemKey, `${RUN}v%`)));
      await step("reports", () => db.delete(schema.reports).where(or(inArray(schema.reports.reporterId, ids), inArray(schema.reports.reportedId, ids))));
      await step("weekly hours", () => db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, ids)));
      await step("calendars", () => db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids)));
      await step("suggestion hides", () => db.delete(schema.suggestionHides).where(or(inArray(schema.suggestionHides.viewerId, ids), inArray(schema.suggestionHides.hostId, ids))));
      await step("suggestion days", () => db.delete(schema.suggestionDays).where(inArray(schema.suggestionDays.viewerId, ids)));
      await step("suggestions", () => db.delete(schema.suggestionShows).where(or(inArray(schema.suggestionShows.viewerId, ids), inArray(schema.suggestionShows.hostId, ids))));
      await step("follows", () => db.delete(schema.follows).where(or(inArray(schema.follows.followerId, ids), inArray(schema.follows.hostId, ids))));
      await step("blocks", () => db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, ids), inArray(schema.blocks.blockedId, ids))));
      await step("bio checks", () => db.delete(schema.bioChecks).where(inArray(schema.bioChecks.userId, ids)));
      await step("admin actions", () => db.delete(schema.adminActions).where(or(inArray(schema.adminActions.adminId, ids), inArray(schema.adminActions.targetUserId, ids))));
      await step("emails", () => db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `postscheck-${RUN}-%`)));
      await step("accounts on networks", () => db.delete(schema.socialAccounts).where(inArray(schema.socialAccounts.userId, ids)));
      await step("host settings", () => db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids)));
      await step("profiles", () => db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids)));
      await step("sessions", () => db.delete(schema.session).where(inArray(schema.session.userId, ids)));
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
