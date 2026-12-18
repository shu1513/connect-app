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
 * stops the round, and three days of failed looks are told. What was not seen in its list for 30 days is deleted.
 *
 * The website's home feed with text posts (plans/144-text-posts-by-hosts.md, part 3): a followed host's text posts
 * stand among the videos in one order; three of one host in ten counts both kinds; nothing older than 30 days,
 * nothing that is not shown to everyone, nothing of a paused or closed host or a hidden page, nothing after a
 * block or "Unfollow", nothing while the founder's switch for text posts is off; a text card leaves an open home
 * page with the next answer, also in a feed that is full; and what the phone apps are handed holds no text post.
 *
 * It sets the founder's switches for posts and for text posts, so it only runs against a database made for checking (its name must end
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
  const { deleteTextPost } = await import("../src/lib/posts/text");
  const V = await import("../src/lib/posts/views");
  const P = await import("../src/lib/profiles/profiles");
  const { closeAccount } = await import("../src/lib/profiles/closing");
  const { switches, setSwitches } = await import("../src/lib/safety/switches");
  const { createReport } = await import("../src/lib/safety/reports");
  const { TERMS_VERSION } = await import("../src/lib/terms");

  const sources = schema.postSources;
  const posts = schema.networkPosts;
  const texts = schema.textPosts;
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

  /** The pretend YouTube: what each channel's public list holds, and each video's title and day. */
  type Known = { title: string; publishedAt: Date };
  const listed = new Map<string, number[]>();
  const known = new Map<string, Known>();
  const asked = { list: [] as string[] };
  let listTrouble: "too_often" | "unavailable" | null = null;
  /** Something that happens while a list is being read (a second helper finishing its own look). */
  let duringList: (() => Promise<unknown>) | null = null;
  const reader: typeof Y.youtube = {
    async list(accountKey) {
      // A channel this run did not make (another script left it in this database) cannot be read here.
      if (!accountKey.startsWith(`UC${RUN}`)) return { kind: "unavailable" };
      asked.list.push(accountKey);
      if (duringList) await duringList();
      if (listTrouble) return { kind: listTrouble };
      const numbers = listed.get(accountKey);
      if (!numbers) return { kind: "no_account" };
      return { kind: "listed", videos: numbers.flatMap((n) => (known.has(video(n)) ? [{ itemKey: video(n), ...known.get(video(n))! }] : [])) };
    },
  };
  const forget = () => {
    asked.list.length = 0;
  };
  const round = (at: Date) => runPostRound(at, { reader });

  /** She signs in at Google, and Google names her channel: what the return from "Connect your YouTube" calls (plans/106-sign-in-only.md). */
  async function confirmYouTube(userId: string, name: string, accountKey: string, at: Date) {
    await P.confirmSocialByLogin({ userId, network: "youtube", accountId: accountKey, username: name, now: at });
    return { outcome: "confirmed" };
  }

  try {
    // ---------------------------------------------------------------- the plain rules
    check("a saved list of networks is read strictly", R.readNetworks("youtube, tiktok ,youtube,x").join() === "youtube" && R.readNetworks(null).length === 0 && R.readNetworks("").length === 0);
    check("a video's addresses are built from its number", R.postAddress("youtube", "dQw4w9WgXcQ") === "https://www.youtube.com/watch?v=dQw4w9WgXcQ" && R.playerAddress("youtube", "dQw4w9WgXcQ")?.startsWith("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ") === true);
    check("a number of the wrong shape gives no address", R.postAddress("youtube", "../x") === null && R.playerAddress("youtube", "dQw4w9WgXcQ&x=1") === null && R.pictureAddresses("youtube", "a/b").length === 0);
    check("a picture is fetched from YouTube's picture server only", R.pictureAddresses("youtube", "dQw4w9WgXcQ").every((address) => new URL(address).hostname === "i.ytimg.com"));
    check("a long title is cut, a short one kept, line breaks become spaces", Array.from(R.cutWords("a".repeat(500))).length === R.POSTS.wordsMax && R.cutWords("  two\nlines ") === "two lines");
    const t0 = new Date("2026-12-01T12:00:00Z");
    const list = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ itemKey: `old${n}`, title: "t", publishedAt: new Date(t0.getTime() - n * DAY) }));
    check("the first look takes her newest six", R.toTake(list, new Set(), new Set(), { startedAt: t0, firstLook: true }).join() === "old1,old2,old3,old4,old5,old6");
    check("a later look takes nothing that is older than the start", R.toTake(list, new Set(), new Set(), { startedAt: t0, firstLook: false }).length === 0);
    check("a later look takes what is new, and not what is kept or was taken down", R.toTake([{ itemKey: "new1", title: "t", publishedAt: new Date(t0.getTime() + HOUR) }, { itemKey: "new2", title: "t", publishedAt: new Date(t0.getTime() + 2 * HOUR) }, { itemKey: "new3", title: "t", publishedAt: new Date(t0.getTime() + 3 * HOUR) }, ...list], new Set(["new1"]), new Set(["new2"]), { startedAt: t0, firstLook: false }).join() === "new3");
    check("a listed video is shown; one whose title holds a refused word is held back", R.stateFor("Hello", () => false) === "shown" && R.stateFor("Hello", () => true) === "held");
    const many = Array.from({ length: 17 }, (_, n) => ({ id: `p${String(n).padStart(2, "0")}`, publishedAt: new Date(t0.getTime() - n * HOUR) }));
    check("more than fifteen: the oldest leave", R.beyondKept(many).sort().join() === "p15,p16");

    // ---------------------------------------------------------------- reading YouTube's answers
    const UC = "UCBR8-60-B28hp2BmDPdntcQ";
    const entry = (id: string, owner: string, at: string) => `<entry><id>yt:video:${id}</id><yt:videoId>${id}</yt:videoId><yt:channelId>${owner}</yt:channelId><title>T &amp; t</title><published>${at}</published></entry>`;
    const feed = `<?xml version="1.0"?><feed xmlns:yt="x"><yt:channelId>${UC.slice(2)}</yt:channelId><title>C</title>${entry("ixuNjxjSfmM", UC, "2026-12-08T17:00:28+00:00")}${entry("dpolCzpQ_bk", "UCxxxxxxxxxxxxxxxxxxxxxx", "2026-12-07T17:00:28+00:00")}${entry("bad id here", UC, "2026-12-06T17:00:28+00:00")}${entry("ixuNjxjSfmM", UC, "2026-12-08T17:00:28+00:00")}</feed>`;
    const read = Y.readListAnswer(200, feed, UC);
    check("the channel's list: only its own videos, each once, with a number of the right shape", read.kind === "listed" && read.videos.length === 1 && read.videos[0].itemKey === "ixuNjxjSfmM" && read.videos[0].publishedAt.toISOString() === "2026-12-08T17:00:28.000Z" && read.videos[0].title === "T & t");
    const odd = Y.readListAnswer(200, feed.replace("T &amp; t", "It&#39;s &amp;lt; &#x1F600; &#0; here"), UC);
    check("a title's letters written by number are read, and nothing is read twice", odd.kind === "listed" && odd.videos[0]?.title === "It's &lt; \u{1F600}  here", JSON.stringify(odd));
    check("a list in which one of her videos has no title is not used at all", Y.readListAnswer(200, feed.replaceAll("<title>T &amp; t</title>", ""), UC).kind === "unavailable");
    check("a list that names another channel is not used", Y.readListAnswer(200, feed, "UCyyyyyyyyyyyyyyyyyyyyyy").kind === "unavailable");
    check("no such channel, asked too often, and anything else are told apart", Y.readListAnswer(404, "", UC).kind === "no_account" && Y.readListAnswer(429, "", UC).kind === "too_often" && Y.readListAnswer(500, "", UC).kind === "unavailable" && Y.readListAnswer(200, "<html>", UC).kind === "unavailable");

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
    for (let n = 1; n <= 8; n++) known.set(video(n), { title: `Video ${n}`, publishedAt: new Date(day0.getTime() - n * DAY) });
    listed.set(annaChannel, [1, 2, 3, 4, 5, 6, 7, 8]);
    await db.update(sources).set({ isOn: true }).where(eq(sources.userId, anna));
    await round(day0);
    check("switch off: nobody is asked, even for a source that is on", asked.list.length === 0);
    await db.update(sources).set({ isOn: false }).where(eq(sources.userId, anna));

    // ---------------------------------------------------------------- switched on
    await setSwitches({ postsNetworks: ["youtube"] });
    check("the switch is read back", (await switches()).postsNetworks.join() === "youtube");
    check("switched on by her: no new proof is needed for a channel whose number is kept", (await P.switchVideos(anna, "youtube", true, { clock: () => day0 })).outcome === "on" && (await sourceOf(anna))?.isOn === true);

    // Of her newest six, video 3 has a word in its title that the message filter refuses.
    known.get(video(3))!.title = "jiz video";
    const { hasNotAllowedWord } = await import("../src/lib/conversations/filter");
    check("(the word used below is one the filter refuses)", hasNotAllowedWord("jiz video"));
    forget();
    const first = await round(day0);
    check("the first look reads her channel's list once, and nothing else is asked of YouTube", asked.list.join() === annaChannel, JSON.stringify(first));
    const states = async (numbers: number[]) => (await Promise.all(numbers.map((n) => stateOf(anna, n)))).join();
    check("her newest six are posts: five shown, the one with the refused word held back; the two older ones are not taken", (await states([1, 2, 3, 4, 5, 6, 7, 8])) === "shown,shown,held,shown,shown,shown,none,none", await states([1, 2, 3, 4, 5, 6, 7, 8]));
    check("each post has its title from the list", (await postsOf(anna)).find((post) => post.itemKey === video(2))?.words === "Video 2");
    check("her page shows the five, newest first, with addresses built from their numbers", (await V.postsOfHost(anna)).map((post) => post.address).join() === [1, 2, 4, 5, 6].map((n) => `https://www.youtube.com/watch?v=${video(n)}`).join());
    forget();
    await round(new Date(day0.getTime() + 5 * MINUTE));
    check("five minutes later it is not her turn", asked.list.length === 0);

    // Two new videos.
    known.set(video(20), { title: "Brand new", publishedAt: new Date(day0.getTime() + 10 * MINUTE) });
    known.set(video(21), { title: "Going live", publishedAt: new Date(day0.getTime() + 11 * MINUTE) });
    listed.set(annaChannel, [21, 20, 1, 2, 3, 4, 5, 6, 7, 8]);
    const at16 = new Date(day0.getTime() + 16 * MINUTE);
    const secondLook = await round(at16);
    check("a later look takes what is new, and nothing that is older than her start", (await states([20, 21, 7, 8])) === "shown,shown,none,none" && secondLook.taken === 2, JSON.stringify(secondLook));
    check("the kept ones that are still in the list are marked as seen", secondLook.confirmed === 6 && (await postsOf(anna)).every((post) => post.checkedAt.getTime() === at16.getTime()), JSON.stringify(secondLook));

    // A title changes; another title gains a refused word.
    known.get(video(2))!.title = "A better title";
    known.get(video(6))!.title = "jiz again";
    const at80 = new Date(day0.getTime() + 80 * MINUTE);
    await round(at80);
    check("a kept post takes the title of today, and is held back when that title holds a refused word", (await postsOf(anna)).find((post) => post.itemKey === video(2))?.words === "A better title" && (await stateOf(anna, 6)) === "held" && (await stateOf(anna, 2)) === "shown");

    // "Hide" and "Show again".
    const idOf = async (n: number) => (await postsOf(anna)).find((post) => post.itemKey === video(n))!.id;
    await setPostHidden(ben, await idOf(20), true);
    check("another host cannot hide her post", (await stateOf(anna, 20)) === "shown");
    await setPostHidden(anna, await idOf(20), true);
    await setPostHidden(anna, await idOf(3), false);
    check("she hides one; a held one is not shown by \"Show again\"", (await stateOf(anna, 20)) === "hidden" && (await stateOf(anna, 3)) === "held");
    check("everyone else no longer sees it, she does", !(await V.postsOfHost(anna)).some((post) => post.id.length > 0 && post.address.endsWith(video(20))) && (await V.postsOfHost(anna, { own: true })).some((post) => post.hidden && post.address.endsWith(video(20))));
    check("a hidden post cannot be reported or opened by address, its picture can still be fetched for her", (await V.openPost(await idOf(20))) === null && (await V.pictureOf(await idOf(20)))?.itemKey === video(20) && (await V.pictureOf(await idOf(3))) === null);

    // For a moment YouTube hands out an older copy of her list, without video 1 and without her newest one.
    const idOf1 = await idOf(1);
    const idOf21 = await idOf(21);
    listed.set(annaChannel, [20, 2, 3, 4, 5, 6, 7, 8]);
    const stale = await round(new Date(day0.getTime() + 95 * MINUTE));
    check("a video that is missing from the list for a moment keeps its post", (await stateOf(anna, 1)) === "shown" && (await stateOf(anna, 21)) === "shown" && stale.removed === 0, JSON.stringify(stale));
    listed.set(annaChannel, []);
    const empty = await round(new Date(day0.getTime() + 110 * MINUTE));
    check("a list that comes back empty once removes nothing", (await postsOf(anna)).length === 8 && empty.removed === 0, JSON.stringify(empty));
    listed.set(annaChannel, [21, 20, 1, 2, 3, 4, 5, 6, 7, 8]);
    await round(new Date(day0.getTime() + 125 * MINUTE));
    check("back in the list, it is the same post as before, and the hidden one is still hidden", (await idOf(1)) === idOf1 && (await idOf(21)) === idOf21 && (await stateOf(anna, 20)) === "hidden");

    // A day on: she deleted video 1 (or made it private or unlisted: the list shows none of those). Video 6 has its
    // old title back. The hidden video 20 has a refused word in its title now.
    listed.set(annaChannel, [21, 20, 2, 3, 4, 5, 6, 7, 8]);
    known.get(video(6))!.title = "Video 6";
    known.get(video(20))!.title = "jiz new";
    forget();
    const dayOn = new Date(day0.getTime() + 26 * HOUR);
    const again = await round(dayOn);
    check("one list without it removes nothing, however long ago the list before it was read", (await stateOf(anna, 1)) === "shown" && again.removed === 0 && asked.list.join() === annaChannel, JSON.stringify(again));
    check("a title without the refused word is shown again; the hidden one stays hidden and takes its new title", (await stateOf(anna, 6)) === "shown" && (await stateOf(anna, 20)) === "hidden" && (await postsOf(anna)).find((post) => post.itemKey === video(20))?.words === "jiz new");
    const shownAgain = await setPostHidden(anna, await idOf(20), false);
    check("\"Show again\" on a video whose title holds a refused word by now: held back at once, and the step says so", (await stateOf(anna, 20)) === "held" && shownAgain === "held");
    known.get(video(20))!.title = "Brand new";
    const secondWithout = await round(new Date(dayOn.getTime() + 16 * MINUTE));
    check("the second list without it, more than three hours after it was last seen: its post is deleted", (await stateOf(anna, 1)) === "none" && secondWithout.removed === 1, JSON.stringify(secondWithout));
    check("and the held one is shown once its title no longer holds the word", (await stateOf(anna, 20)) === "shown");
    const hid = await setPostHidden(anna, await idOf(20), true);
    const back = await setPostHidden(anna, await idOf(20), false);
    check("\"Show again\" on an ordinary video shows it at once", (await stateOf(anna, 20)) === "shown" && hid === "hidden" && back === "shown" && (await setPostHidden(ben, await idOf(20), true)) === null);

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

    // ---------------------------------------------------------------- text posts in the website's home feed (plans/144, part 3)
    console.log("\nText posts in the home feed");
    /** A text post of this host, written at this moment. */
    const write = async (hostId: string, words: string, at: Date, state = "shown") => (await db.insert(texts).values({ userId: hostId, words, createdAt: at, state }).returning({ id: texts.id }))[0].id;
    const home = (viewer: string = sam) => V.homeFeedFor(viewer, feedAt, nobodyNow);
    const isText = (card: { post: object }) => "text" in card.post;
    const t1 = await write(anna, "Anna's newest words", new Date(feedAt.getTime() - 5 * MINUTE));
    const t2 = await write(anna, "Anna's older words", new Date(feedAt.getTime() - 30 * HOUR));
    const annaTexts = [t1, t2];
    /** Nothing of her text posts reaches him: not in the feed, not among the numbers that follow, not by asking for a number. */
    const noTextOfHers = async () => {
      const feed = await home();
      const everything = [...feed.cards.map((card) => card.post.id), ...feed.rest];
      return !feed.cards.some(isText) && annaTexts.every((id) => !everything.includes(id)) && (await V.homeFeedCards(sam, annaTexts, feedAt)).length === 0;
    };
    await db.insert(schema.follows).values({ followerId: sam, hostId: anna, how: "self" });
    await setSwitches({ textPosts: false });
    const videosOnly = await home();
    check("the switch for text posts off: the website's feed holds her videos and no text post", videosOnly.cards.map((card) => card.post.id).join() === shownNow.map((post) => post.id).join() && (await noTextOfHers()));
    await setSwitches({ textPosts: true });
    const mixed = await home();
    // Her two newest videos were published about 27 hours before the feed is read, the others days before: one text post is newer than all, the other lies between.
    const expected = [...shownNow.map((post) => ({ id: post.id, at: post.publishedAt.getTime() })), { id: t1, at: feedAt.getTime() - 5 * MINUTE }, { id: t2, at: feedAt.getTime() - 30 * HOUR }].sort((a, b) => b.at - a.at).map((one) => one.id);
    check(
      "switched on: a follower's feed holds her text posts among her videos, the newest first across both kinds",
      mixed.cards.map((card) => card.post.id).join() === expected.join() && expected[0] === t1 && expected.indexOf(t2) > 1 && expected.indexOf(t2) < expected.length - 1 && mixed.rest.length === 0,
      JSON.stringify(mixed.cards.map((card) => card.post.words)),
    );
    const textCard = mixed.cards[0];
    check(
      "a text card carries her words, when it was written, her name, her page and her price, and is never marked suggested",
      "text" in textCard.post && textCard.post.words === "Anna's newest words" && textCard.post.publishedIso === new Date(feedAt.getTime() - 5 * MINUTE).toISOString() && textCard.post.takenDown === null && !textCard.post.waiting && textCard.host.id === anna && textCard.host.handle.length > 0 && textCard.host.name === "Host anna" && textCard.host.price === "Free calls" && !textCard.suggested,
      JSON.stringify(textCard),
    );
    const byNumber = await V.homeFeedCards(sam, [t2, shownNow[0].id, t1, "not-a-number"], feedAt);
    check("the next cards come by their numbers, in the order asked, both kinds", byNumber.map((card) => card.post.id).join() === [t2, shownNow[0].id, t1].join() && isText(byNumber[0]) && !isText(byNumber[1]));
    check("nobody gets a text card of a host they do not follow, in the feed or by asking for its number", (await home(staff)).cards.length === 0 && (await V.homeFeedCards(staff, annaTexts, feedAt)).length === 0 && (await V.homeFeedCards(ben, annaTexts, feedAt)).length === 0);

    // What the phone apps are handed (src/lib/app-door/posts.ts reads `feedFor` and `feedCards`): videos only, as before this part.
    await db.insert(schema.follows).values({ followerId: sam, hostId: ben, how: "self" });
    const benText = await write(ben, "Ben has words only", new Date(feedAt.getTime() - 10 * MINUTE));
    const forApps = await V.feedFor(sam, feedAt, nobodyNow);
    check(
      "the phone apps' feed holds no text post: the same cards as before, no number of a text post among the ones that follow, and no host who has words only",
      forApps.cards.map((card) => card.post.id).join() === shownNow.map((post) => post.id).join() && forApps.cards.every((card) => !isText(card)) && ![...forApps.cards.map((card) => card.post.id), ...forApps.rest].some((id) => [t1, t2, benText].includes(id)) && forApps.hosts.map((host) => host.id).join() === anna,
      JSON.stringify({ cards: forApps.cards.map((card) => card.post.words), rest: forApps.rest.length, hosts: forApps.hosts.length }),
    );
    check("the phone apps get no text card by asking for its number either", (await V.feedCards(sam, [t1, shownNow[0].id, t2, benText], feedAt, nobodyNow)).map((card) => card.post.id).join() === shownNow[0].id);
    const withBen = await home();
    check("on the website a host who has words only is in the feed, and is named among its hosts", withBen.cards.some((card) => card.post.id === benText && card.host.id === ben) && withBen.hosts.map((host) => host.id).sort().join() === [anna, ben].sort().join());
    await db.delete(texts).where(eq(texts.id, benText));
    await db.delete(schema.follows).where(and(eq(schema.follows.followerId, sam), eq(schema.follows.hostId, ben)));

    // The 30 days.
    const nearlyOld = await write(anna, "Written 29 days and 23 hours ago", new Date(feedAt.getTime() - 30 * DAY + HOUR));
    const tooOld = await write(anna, "Written 30 days and one hour ago", new Date(feedAt.getTime() - 30 * DAY - HOUR));
    const aged = await home();
    check("a text post older than 30 days is not in the feed, by its number either; one an hour short of it is", aged.cards.some((card) => card.post.id === nearlyOld) && ![...aged.cards.map((card) => card.post.id), ...aged.rest].includes(tooOld) && (await V.homeFeedCards(sam, [tooOld, nearlyOld], feedAt)).map((card) => card.post.id).join() === nearlyOld);
    await db.delete(texts).where(inArray(texts.id, [nearlyOld, tooOld]));

    // Only a post that everyone sees.
    const notShown = { waiting: await write(anna, "Hidden by three reports", new Date(feedAt.getTime() - 6 * MINUTE), "waiting"), withdrawn: await write(anna, "Deleted by her while reported", new Date(feedAt.getTime() - 7 * MINUTE), "withdrawn"), takenDown: await write(anna, "Taken down", new Date(feedAt.getTime() - 8 * MINUTE), "taken_down") };
    const restored = await write(anna, "Restored by the founder", new Date(feedAt.getTime() - 9 * MINUTE), "cleared");
    const seen = await home();
    const seenIds = [...seen.cards.map((card) => card.post.id), ...seen.rest];
    check("a post that waits for the founder, one she deleted while it was reported and one taken down are not in the feed, by their numbers either; one the founder restored is", Object.values(notShown).every((id) => !seenIds.includes(id)) && seenIds.includes(restored) && (await V.homeFeedCards(sam, [...Object.values(notShown), restored], feedAt)).map((card) => card.post.id).join() === restored);
    await db.delete(texts).where(inArray(texts.id, [...Object.values(notShown), restored]));

    // Her account, her page, a block, "Unfollow".
    check("(before the next checks her text posts are in his feed)", !(await noTextOfHers()));
    await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, anna));
    check("a paused host's text posts leave the feed", await noTextOfHers());
    await db.update(schema.user).set({ pausedAt: null, closedAt: new Date() }).where(eq(schema.user.id, anna));
    check("so do those of a host whose account is closed", await noTextOfHers());
    await db.update(schema.user).set({ closedAt: null }).where(eq(schema.user.id, anna));
    await db.update(schema.hostProfiles).set({ hidden: true }).where(eq(schema.hostProfiles.userId, anna));
    check("and those of a host who hid her page", await noTextOfHers());
    await db.update(schema.hostProfiles).set({ hidden: false }).where(eq(schema.hostProfiles.userId, anna));
    await db.insert(schema.blocks).values({ blockerId: sam, blockedId: anna });
    check("he blocked her: nothing of her text posts is in his feed", (await noTextOfHers()) && (await home()).hosts.length === 0);
    await db.delete(schema.blocks).where(eq(schema.blocks.blockerId, sam));
    await db.insert(schema.blocks).values({ blockerId: anna, blockedId: sam });
    check("she blocked him: the same", (await noTextOfHers()) && (await home()).hosts.length === 0);
    await db.delete(schema.blocks).where(eq(schema.blocks.blockerId, anna));
    await db.update(schema.follows).set({ unfollowedAt: new Date() }).where(and(eq(schema.follows.followerId, sam), eq(schema.follows.hostId, anna)));
    check("after \"Unfollow\" her text posts leave the feed", (await noTextOfHers()) && (await home()).cards.length === 0);
    await db.update(schema.follows).set({ unfollowedAt: null }).where(and(eq(schema.follows.followerId, sam), eq(schema.follows.hostId, anna)));
    check("(afterwards they are back)", !(await noTextOfHers()));

    // Three of one host in ten, across both kinds. Three more hosts he follows have three text posts each, all older than
    // Anna's four newest posts (a text post, two videos, a text post) and newer than her other videos.
    const others = [await host("ina"), await host("jo"), await host("kim")];
    await db.insert(schema.follows).values(others.map((hostId) => ({ followerId: sam, hostId, how: "self" })));
    const otherTexts: string[] = [];
    for (let n = 0; n < 3; n++) for (const [place, hostId] of others.entries()) otherTexts.push(await write(hostId, `Other host ${place + 1}, post ${n + 1}`, new Date(feedAt.getTime() - (40 + n) * HOUR - place * MINUTE)));
    const shared = await home();
    const annaInTen = shared.cards.filter((card) => card.host.id === anna).map((card) => card.post.id);
    check(
      "three of one host in ten counts her videos and her text posts together: her three newest of both kinds, then the others'; her fourth waits",
      shared.cards.length === 10 && annaInTen.join() === expected.slice(0, 3).join() && isText(shared.cards[0]) && !isText(shared.cards[1]) && shared.cards.slice(3).map((card) => card.post.id).join() === otherTexts.slice(0, 7).join() && shared.rest.includes(t2),
      JSON.stringify(shared.cards.map((card) => card.post.words)),
    );
    await db.delete(texts).where(inArray(texts.id, otherTexts));
    await db.delete(schema.follows).where(and(eq(schema.follows.followerId, sam), inArray(schema.follows.hostId, others)));

    // A card on an open home page. The page asks again every minute, and keeps a card while the newest answer knows
    // its post (`cardsStill`). A feed that is not full first.
    const stays = (onScreen: Awaited<ReturnType<typeof home>>["cards"], newest: Awaited<ReturnType<typeof home>>) =>
      R.cardsStill(onScreen, { hosts: newest.hosts.map((one) => one.id), videoHosts: newest.hosts.filter((one) => one.videos).map((one) => one.id), suggestedHosts: newest.hosts.filter((one) => one.suggested).map((one) => one.id), known: [...newest.cards.map((card) => card.post.id), ...newest.rest] }).map((card) => card.post.id);
    const t3 = await write(anna, "Words she deletes", new Date(feedAt.getTime() - 4 * MINUTE));
    const openPage = await home();
    check("(an open home page shows the post she is about to delete)", openPage.cards[0].post.id === t3);
    check("she deletes a text post: it is gone for good", (await deleteTextPost(anna, t3)) === "deleted");
    check("the card leaves the open page with the next answer, and every other card stays", stays(openPage.cards, await home()).join() === openPage.cards.slice(1).map((card) => card.post.id).join());

    // A feed that is full: one more host he follows has 105 text posts, so the feed ends at 100 cards.
    const hal = await host("hal");
    await db.insert(schema.follows).values({ followerId: sam, hostId: hal, how: "self" });
    await db.insert(texts).values(Array.from({ length: 105 }, (_, n) => ({ userId: hal, words: `Hal ${n + 1}`, createdAt: new Date(feedAt.getTime() - HOUR - n * MINUTE) })));
    const full = await home();
    const onScreen = full.cards;
    const annasOnScreen = onScreen.filter((card) => card.host.id === anna);
    const hiddenVideo = annasOnScreen.find((card) => !isText(card))!.post.id;
    check("the feed is full: 100 cards, ten of them on the screen, with both of her text posts and some of her videos", full.cards.length === 10 && full.cards.length + full.rest.length === R.FEED.most && annasOnScreen.filter(isText).map((card) => card.post.id).join() === [t1, t2].join() && annasOnScreen.some((card) => !isText(card)));
    check("she deletes one text post", (await deleteTextPost(anna, t1)) === "deleted");
    await db.update(texts).set({ state: "waiting" }).where(eq(texts.id, t2));
    await setPostHidden(anna, hiddenVideo, true);
    const fullAgain = await home();
    const left = stays(onScreen, fullAgain);
    check(
      "in a full feed too, a text post that was deleted and one that three reports have hidden leave the open page with the next answer",
      fullAgain.cards.length + fullAgain.rest.length === R.FEED.most && !left.includes(t1) && !left.includes(t2) && left.length === onScreen.length - 2,
      `${left.length} of ${onScreen.length} stay`,
    );
    check("(a video missing from a full answer stays while its host is named, as before this part: it may only have fallen behind)", left.includes(hiddenVideo) && ![...fullAgain.cards.map((card) => card.post.id), ...fullAgain.rest].includes(hiddenVideo));
    await setPostHidden(anna, hiddenVideo, false);
    // All her videos gone at once (she switched her channel off), while a text post of hers keeps her named.
    const [stillHers] = await db.insert(texts).values({ userId: anna, words: "Words that keep her named", createdAt: new Date(feedAt.getTime() - 2 * MINUTE) }).returning({ id: texts.id });
    const hersShown = (await db.select({ id: posts.id }).from(posts).where(and(eq(posts.userId, anna), eq(posts.state, "shown")))).map((row) => row.id);
    await db.update(posts).set({ state: "hidden" }).where(inArray(posts.id, hersShown));
    const noVideos = await home();
    check(
      "in a full feed, when all her videos are gone and only a text post keeps her named, her videos leave the open page",
      noVideos.cards.length + noVideos.rest.length === R.FEED.most && [...noVideos.cards.map((card) => card.post.id), ...noVideos.rest].includes(stillHers.id) && noVideos.hosts.some((one) => one.id === anna && !one.videos) && !stays(onScreen, noVideos).some((id) => annasOnScreen.some((card) => card.post.id === id)),
    );
    await db.update(posts).set({ state: "shown" }).where(inArray(posts.id, hersShown));
    await db.delete(texts).where(inArray(texts.userId, [anna, hal]));
    await db.delete(schema.follows).where(eq(schema.follows.followerId, sam));
    await setSwitches({ textPosts: before.textPosts });

    // Suggested posts in the feed (part 7, C15). Anna is one of Sam's suggested hosts of the day; he does not follow her.
    const { suggestionDay, SUGGESTIONS_ON } = await import("../src/lib/suggestions/rules");
    if (!SUGGESTIONS_ON) console.log("  suggested hosts are off (SUGGESTIONS_ON): skipped");
    else {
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
    }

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
    check("a video that was taken down is never taken again", asked.list.length === 1 && (await stateOf(anna, 21)) === "none");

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
    known.set(video(30), { title: "Ben one", publishedAt: new Date(benAt.getTime() - DAY) });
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

    // YouTube says "no such channel" about his channel.
    listed.delete(benChannel);
    const goneAt = new Date(failAt.getTime() + 2 * HOUR);
    await round(goneAt);
    check("one \"no such channel\" removes nothing", (await postsOf(ben)).length === 1 && (await sourceOf(ben))?.failingSince?.getTime() === goneAt.getTime());
    const laterAt = new Date(goneAt.getTime() + HOUR);
    await db.update(sources).set({ failingSince: new Date(laterAt.getTime() - 3 * DAY - MINUTE), nextLookAt: laterAt }).where(eq(sources.userId, ben));
    const closed = await round(laterAt);
    check("nor does it after three days: YouTube gives that answer for a channel it only cannot read right now too", (await postsOf(ben)).length === 1 && closed.removed === 0 && (await failingSources(laterAt, ben)).length === 1, JSON.stringify(closed));

    // ---------------------------------------------------------------- the account changes
    const [annaEntry] = await db.select().from(schema.socialAccounts).where(and(eq(schema.socialAccounts.userId, anna), eq(schema.socialAccounts.network, "youtube")));
    await P.removeSocialName(anna, annaEntry.id);
    check("she removes the account: the source and its posts are gone in the same step", (await sourceOf(anna)) === undefined && (await postsOf(anna)).length === 0);

    await P.confirmSocialByLogin({ userId: ben, network: "youtube", accountId: channel("benother"), username: `pc${RUN}benother` });
    check("he connects another channel: the old source and its posts are gone in the same step, and the new channel's source is opened", (await sourceOf(ben))?.accountKey === channel("benother") && (await postsOf(ben)).length === 0);
    await P.switchVideos(ben, "youtube", false);

    // An account confirmed before Connect kept a channel's number: by its name alone nothing is ever read.
    const carl = await host("carl");
    await db.insert(schema.socialAccounts).values({ userId: carl, network: "youtube", nameTyped: `pc${RUN}carl`, nameKey: `pc${RUN}carl`, url: "https://example.test/yt", code: "CARLCODE", codeExpiresAt: new Date(start.getTime() - DAY), confirmedAt: new Date(start.getTime() - 30 * DAY) });
    const carlChannel = channel("carl");
    const clock = new Date();
    const without = await P.switchVideos(carl, "youtube", true, { clock: () => clock });
    check("an account from the days of the code has no channel number: nothing is opened, and she is told to sign in once", without.outcome === "sign_in" && (await sourceOf(carl)) === undefined);
    await P.confirmSocialByLogin({ userId: carl, network: "youtube", accountId: carlChannel, username: `pc${RUN}carl`, now: clock });
    check("she signs in at Google with that channel: the source is opened from Google's number, switched on", (await sourceOf(carl))?.accountKey === carlChannel && (await sourceOf(carl))?.isOn === true);

    // The same channel for a second host.
    const dora = await host("dora");
    await db.insert(schema.socialAccounts).values({ userId: dora, network: "youtube", nameTyped: `pc${RUN}dora`, nameKey: `pc${RUN}dora`, url: "https://example.test/yt", code: "DORACODE", codeExpiresAt: new Date(start.getTime() - DAY), confirmedAt: new Date(start.getTime() - 30 * DAY) });
    const second = await P.confirmSocialByLogin({ userId: dora, network: "youtube", accountId: carlChannel, username: `pc${RUN}dora` }).then(
      () => "confirmed",
      (error) => (error instanceof P.ProfileError ? "taken" : Promise.reject(error)),
    );
    check("a channel that is another host's source already is refused", second === "taken" && (await sourceOf(dora)) === undefined && (await sourceOf(carl))?.accountKey === carlChannel);

    // Staff take the account off; and the account is closed.
    known.set(video(40), { title: "Carl one", publishedAt: new Date(clock.getTime() - DAY) });
    listed.set(carlChannel, [40]);
    await round(new Date(clock.getTime() + MINUTE));
    check("(Carl has a post now)", (await postsOf(carl)).length === 1);
    const [carlEntry] = await db.select().from(schema.socialAccounts).where(and(eq(schema.socialAccounts.userId, carl), eq(schema.socialAccounts.network, "youtube")));
    await P.takeAccountOff({ id: carlEntry.id, nameKey: carlEntry.nameKey, by: staff });
    check("staff take the account off: the source and its posts are gone in the same step", (await sourceOf(carl)) === undefined && (await postsOf(carl)).length === 0);

    const erin = await host("erin");
    const erinChannel = channel("erin");
    const erinConfirmed = await confirmYouTube(erin, `pc${RUN}erin`, erinChannel, new Date());
    known.set(video(50), { title: "Erin one", publishedAt: new Date(Date.now() - DAY) });
    listed.set(erinChannel, [50]);
    await round(new Date(Date.now() + MINUTE));
    check("(Erin has a post now)", erinConfirmed.outcome === "confirmed" && (await postsOf(erin)).length === 1);
    // Two helpers at a hand-over: while this one reads her list, the other one finishes its own look.
    known.set(video(51), { title: "Erin two", publishedAt: new Date(Date.now() + 2 * MINUTE) });
    listed.set(erinChannel, [51, 50]);
    const handOver = new Date(Date.now() + 3 * MINUTE);
    await db.update(sources).set({ nextLookAt: handOver }).where(eq(sources.userId, erin));
    duringList = () => db.update(sources).set({ lookedAt: handOver, nextLookAt: new Date(handOver.getTime() + 15 * MINUTE) }).where(eq(sources.userId, erin));
    const superseded = await round(handOver);
    duringList = null;
    check("a list read while another helper finished its own look is thrown away: nothing is written from it", (await postsOf(erin)).length === 1 && superseded.taken === 0 && (await sourceOf(erin))?.nextLookAt.getTime() === handOver.getTime() + 15 * MINUTE, JSON.stringify(superseded));
    await round(new Date(handOver.getTime() + 16 * MINUTE));
    check("the next look of its own takes her new video", (await postsOf(erin)).length === 2);

    // Gina has fifteen posts, one of them hidden by her. For a moment YouTube's list lacks the hidden one, and shows a new video.
    const gina = await host("gina");
    const ginaChannel = channel("gina");
    await confirmYouTube(gina, `pc${RUN}gina`, ginaChannel, new Date());
    const ginaAt = new Date(Date.now() + 30 * MINUTE);
    const [ginaSource] = await db.update(sources).set({ startedAt: new Date(ginaAt.getTime() - 2 * DAY), lookedAt: ginaAt, nextLookAt: new Date(ginaAt.getTime() + 15 * MINUTE) }).where(eq(sources.userId, gina)).returning();
    const fifteen = Array.from({ length: 15 }, (_, i) => 62 + i);
    for (const n of fifteen) known.set(video(n), { title: `Gina ${n}`, publishedAt: new Date(ginaAt.getTime() - (n - 61) * HOUR) });
    await db.insert(posts).values(fifteen.map((n) => ({ sourceId: ginaSource.id, userId: gina, network: "youtube", itemKey: video(n), words: `Gina ${n}`, publishedAt: known.get(video(n))!.publishedAt, state: n === 63 ? "hidden" : "shown", checkedAt: ginaAt })));
    const hiddenId = (await postsOf(gina)).find((post) => post.itemKey === video(63))!.id;
    known.set(video(77), { title: "Gina new", publishedAt: new Date(ginaAt.getTime() + MINUTE) });
    listed.set(ginaChannel, [77, ...fifteen.filter((n) => n !== 63)]);
    await round(new Date(ginaAt.getTime() + 16 * MINUTE));
    const withNew = await postsOf(gina);
    check("at the limit of fifteen, a new video does not push out a post whose video is only missing from the list for a moment", withNew.length === 16 && withNew.some((post) => post.itemKey === video(77)) && withNew.find((post) => post.itemKey === video(63))?.id === hiddenId, `${withNew.length} posts`);
    listed.set(ginaChannel, [77, ...fifteen.filter((n) => n !== 76)]);
    await round(new Date(ginaAt.getTime() + 32 * MINUTE));
    const hiddenStill = (await postsOf(gina)).find((post) => post.itemKey === video(63));
    check("back in the list, it is the same post, still hidden", hiddenStill?.id === hiddenId && hiddenStill.state === "hidden");
    check("her own page never shows more than fifteen", (await V.postsOfHost(gina, { own: true })).length <= 15, String((await V.postsOfHost(gina, { own: true })).length));
    // What was not seen in its channel's list for 30 days is deleted, whatever the switches say.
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
    check("not seen for 30 days: deleted, with the founder's switch off and nobody asked", (await postsOf(frank)).map((post) => post.itemKey).join() === video(61) && asked.list.length === 0);
    await setSwitches({ postsNetworks: ["youtube"] });

    await closeAccount({ userId: erin, by: staff, byOwner: false });
    check("the account is closed: her sources and posts are deleted at once", (await sourceOf(erin)) === undefined && (await postsOf(erin)).length === 0);
  } finally {
    // Only what this run made is removed, and the founder's switch is put back.
    await setSwitches({ postsNetworks: before.postsNetworks, textPosts: before.textPosts }).catch((error) => check("afterwards: the founder's switches for posts are put back", false, String(error)));
    const ids = made;
    if (ids.length > 0) {
      const step = async (label: string, work: () => Promise<unknown>) => work().catch((error) => check(`afterwards: ${label}`, false, String(error).slice(0, 200)));
      await step("posts", () => db.delete(posts).where(inArray(posts.userId, ids)));
      await step("text posts", () => db.delete(texts).where(inArray(texts.userId, ids)));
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
