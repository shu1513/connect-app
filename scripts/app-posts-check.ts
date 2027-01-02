/**
 * Testing tool: a host's new videos as posts, from the phone app (plans/103-new-videos-as-posts.md,
 * part 3): the videos on a host's page, the home feed and its next cards, "Hide" and "Show again",
 * the slide under a confirmed account, and a report from a video. And post results from the app
 * (plans/161-post-results.md, part 4): the two signals of the feed, the line under her own posts, "Insights". It asks the app running on this
 * computer the way the phone app does.
 *
 * It checks who gets what (a guest, a follower, someone who does not follow, the host herself), that
 * a host's account id is in no answer, that the founder's switch takes everything away, and that
 * nothing about a project, a contribution, a diary or a tip is in any answer.
 *
 * It empties the table of attempt limits as it goes and moves the founder's switch, so it only runs
 * against a database made for checking (its name must end in "_check"). It removes what it made and
 * puts the switch back.
 *
 * Usage: DATABASE_URL=…/something_check npx tsx scripts/app-posts-check.ts [--app=http://localhost:3000]
 */
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });

import { randomBytes, randomUUID } from "node:crypto";
import http from "node:http";
import { and, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { APP_ORIGIN } from "../src/lib/auth-rules";
import { APP_HEADER, SIGN_IN_HEADER } from "../src/lib/app-door/rules";
import type { AppFeed, AppFeedMore, AppHome, AppHosting, AppHostingDone, AppHostPage, AppInsights, AppReportForm, AppReportSent, AppStart, Refusal } from "../src/lib/app-door/types";
import { TERMS_VERSION } from "../src/lib/terms";
import { requireLocalDatabase } from "./local-only";

const BASE = process.argv.find((arg) => arg.startsWith("--app="))?.slice("--app=".length).replace(/\/$/, "") ?? "http://localhost:3000";
const RUN = randomUUID().slice(0, 8);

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
type Person = { id: string; name: string; email: string; jar: Jar };
/** Everything the door answered in this run, a refusal too, with who asked: read at the end for what the apps must not have. */
const answered: Array<{ path: string; who: string | null; text: string }> = [];
/** A request the way the phone app sends it: to the door with its sign-in in the app's own header, to the login tool as the kit does. */
async function asApp(path: string, options: { body?: unknown; who?: Person | null; /** The version the copy of the app names: 1.0.0 knows no text posts, 1.1.0 does (plans/144, part 4). */ version?: string } = {}): Promise<Reply> {
  const jar = options.who?.jar;
  const kept = jar?.size ? asCookie(jar) : null;
  const headers: Record<string, string> = { [APP_HEADER]: `android ${options.version ?? "1.0.0"}` };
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
/** The number of the post a card of the feed shows, and its mark "Suggested" (a text card has none). */
type AnyCard = AppFeed["cards"][number];
const vid = (card: AnyCard): string => ("text" in card ? card.text.id : card.video.id);
const mark = (card: AnyCard): string | null | undefined => ("text" in card ? null : card.suggested);
const refusal = (reply: Reply) => (reply.json as Refusal | null)?.error?.code ?? `no code, status ${reply.status}`;

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const MINUTE = HOUR / 60;

async function main() {
  requireLocalDatabase();
  const setting = new URL(process.env.DATABASE_URL ?? "");
  for (const override of ["database", "dbname", "host", "hostaddr", "port", "service"]) {
    if (setting.searchParams.has(override)) throw new Error(`DATABASE_URL must name its database in the address itself, not with "?${override}=".`);
  }
  const { db, schema } = await import("../src/db");
  const [{ name: database }] = (await db.execute(sql`select current_database() as name`)) as unknown as { name: string }[];
  if (!database.endsWith("_check")) throw new Error(`This script empties the attempt limits and moves the founder's switch, so it only runs against a database made for checking (a name ending in "_check"), not "${database}".`);
  const up = await asBrowser("/login").catch(() => null);
  if (!up || up.status !== 200) throw new Error(`The app is not running at ${BASE}. Start it first.`);
  await db.delete(schema.rateLimit);
  const { POST_WORDS, slideWords } = await import("../src/lib/posts/words");
  const { setSwitches, switches } = await import("../src/lib/safety/switches");
  // The app's own readers of these answers: what the server sends must be what the app takes.
  const { isFeed, isFeedMore, isVideos } = await import("../mobile/src/lib/post-rules");
  const { isHostPage } = await import("../mobile/src/lib/host-rules");
  const { isHome } = await import("../mobile/src/lib/home-rules");
  const { isHosting } = await import("../mobile/src/lib/hosting-rules");

  // The switches' row exactly as it is found (or no row at all): that is what is put back.
  const [rowBefore] = await db.select().from(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));
  const switchesBack = async () => {
    if (!rowBefore) await db.delete(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));
    else await db.insert(schema.siteSwitches).values(rowBefore).onConflictDoUpdate({ target: schema.siteSwitches.id, set: rowBefore });
  };
  // Is the app at BASE really working on this same database? A switch is turned here, the app is asked whether it
  // sees it, and the row is put back. Nobody is signed up before this has passed.
  {
    let sees = false;
    try {
      await setSwitches({ appOldestVersion: "9000.0.0" });
      const high = await asApp("/api/app/start");
      await setSwitches({ appOldestVersion: "" });
      const none = await asApp("/api/app/start");
      sees = high.status === 200 && none.status === 200 && (high.json as AppStart | null)?.updateNeeded === true && (none.json as AppStart | null)?.updateNeeded === false;
    } finally {
      await switchesBack();
    }
    if (!sees) throw new Error(`The app at ${BASE} does not see changes made in the database "${database}". It is running against another database; nothing was changed there.`);
  }
  void switches;

  const now = new Date();
  const made: string[] = [];
  /** Signs up the app's way, confirms the email in a browser, finishes "18 and terms" (pretended), and signs in the app's way. */
  async function newPerson(name: string): Promise<Person> {
    await db.delete(schema.rateLimit);
    const person = { name: `Postcheck ${name} ${RUN}`, email: `appposts-${RUN}-${name}@example.test`, password: randomBytes(12).toString("base64url"), jar: new Map() as Jar };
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

  const sources = schema.postSources;
  const posts = schema.networkPosts;
  /** A video's number at the network: eleven letters, as YouTube's are, and this run's own. */
  const key = (n: number) => `${RUN}${String(n).padStart(3, "0")}`;

  try {
    await setSwitches({ postsNetworks: ["youtube"] });
    const anna = await newPerson("anna");
    const sam = await newPerson("sam");
    const ben = await newPerson("ben");
    const handle = `pp${RUN}anna`;
    await db.insert(schema.hostProfiles).values({ userId: anna.id, handle, handleKey: handle, displayName: "Anna Postcheck", pricePer15Cents: 500, status: "approved", usConfirmedAt: now });
    const [youtube] = await db
      .insert(schema.socialAccounts)
      .values({ userId: anna.id, network: "youtube", nameTyped: `pp${RUN}yt`, nameKey: `pp${RUN}yt`, url: "https://example.test/yt", code: "KEEPCODE", codeExpiresAt: new Date(now.getTime() + DAY), confirmedAt: now })
      .returning();
    const [instagram] = await db
      .insert(schema.socialAccounts)
      .values({ userId: anna.id, network: "instagram", nameTyped: `pp${RUN}ig`, nameKey: `pp${RUN}ig`, url: "https://example.test/ig", code: "KEEPIG", codeExpiresAt: new Date(now.getTime() + DAY), confirmedAt: now })
      .returning();
    const [source] = await db
      .insert(sources)
      .values({ userId: anna.id, network: "youtube", accountKey: `UC${RUN}-postcheck-0000000`, nameKey: `pp${RUN}yt`, isOn: true, startedAt: new Date(now.getTime() - 30 * DAY), lookedAt: now, nextLookAt: new Date(now.getTime() + DAY) })
      .returning();
    // Twelve shown (1 is the newest), one she hid herself (13), one that is held back (14).
    const rows = await db
      .insert(posts)
      .values(Array.from({ length: 14 }, (_, i) => ({ sourceId: source.id, userId: anna.id, network: "youtube", itemKey: key(i + 1), words: `Video ${i + 1} of ${RUN}`, publishedAt: new Date(now.getTime() - (i + 1) * HOUR), state: i === 12 ? "hidden" : i === 13 ? "held" : "shown", checkedAt: now })))
      .returning();
    const idOf = (n: number) => rows.find((row) => row.itemKey === key(n))!.id;
    const stateOf = async (n: number) => (await db.select({ state: posts.state }).from(posts).where(eq(posts.id, idOf(n))))[0]?.state;
    const shownIds = Array.from({ length: 12 }, (_, i) => idOf(i + 1));
    const page = async (who: Person | null) => (await asApp(`/api/app/hosts/${handle}`, { who })).json as AppHostPage | null;

    // ---- A host's page
    const forGuest = await page(null);
    check("a guest who is not signed in gets none of her videos (the founder, 18 December 2026), and the app's own reader takes that page", isHostPage(forGuest) && forGuest.videos === null && forGuest.follow === null);
    const forSam = await page(sam);
    check(
      "someone signed in sees her shown videos on her page, newest first, and neither the hidden nor the held one",
      forSam?.videos?.list.map((video) => video.id).join() === shownIds.join() && forSam.videos.title === POST_WORDS.title("Anna Postcheck") && forSam.videos.note === POST_WORDS.cookies("YouTube"),
      JSON.stringify(forSam?.videos?.list.map((video) => video.words)),
    );
    const first = forSam?.videos?.list[0];
    check(
      "each video carries its picture on Connect's own server, YouTube's player without cookies, its own page there, and its words",
      first?.picture === `/posts/${idOf(1)}/picture` && first.player === `https://www.youtube-nocookie.com/embed/${key(1)}?autoplay=1&rel=0` && first.address.includes(key(1)) && first.address.startsWith("https://www.youtube.com/") && first.network === "YouTube" && first.words === `Video 1 of ${RUN}` && first.play === POST_WORDS.play(first.words) && !("watch" in first) && first.hidden === false && !Number.isNaN(Date.parse(first.publishedAt)),
      JSON.stringify(first),
    );
    check("the first six are shown before \"Show more\"", forSam?.videos?.shownFirst === 6 && forSam.videos.more === POST_WORDS.more);
    check("the app's own reader takes the page and its videos, for him and for herself", isHostPage(forSam) && isVideos(forSam?.videos) && isHostPage(await page(anna)) && isVideos((await page(anna))?.videos));
    check("someone signed in has \"Report\" under each video, and no \"Hide\"", forSam?.videos?.report === POST_WORDS.report && forSam.videos.own === false && forSam.videos.list.length === 12);
    const forAnna = await page(anna);
    check(
      "she herself also sees the one she hid, marked so, with \"Hide\" and \"Show again\" and no \"Report\"; never the held one",
      forAnna?.videos?.own === true && forAnna.videos.report === null && forAnna.videos.list.length === 13 && forAnna.videos.list.filter((video) => video.hidden).map((video) => video.id).join() === idOf(13) && forAnna.videos.hide === POST_WORDS.hide && forAnna.videos.showAgain === POST_WORDS.showAgain && forAnna.videos.note.endsWith(POST_WORDS.ownNote),
      JSON.stringify(forAnna?.videos?.list.map((video) => [video.words, video.hidden])),
    );

    // ---- The home feed
    const home = async (who: Person) => (await asApp("/api/app/home", { who })).json as AppHome | null;
    check("someone who follows nobody has no feed on Home", (await home(sam))?.feed === null);
    // Suggested posts (part 7, C15): Anna is one of Sam's suggested hosts of the day, and she has open hours.
    const { suggestionDay, SUGGESTIONS_ON } = await import("../src/lib/suggestions/rules");
    const today = suggestionDay(new Date());
    await db.insert(schema.hostCalendars).values({ userId: anna.id, timeZone: "America/New_York", lengths: "15,30", noticeHours: 24, noticeMinutes: 1440, horizonWeeks: 4, breakMinutes: 5 }).onConflictDoNothing();
    await db.insert(schema.weeklyHours).values([1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ hostId: anna.id, weekday, startMinute: 0, endMinute: 1440 })));
    // She charges for calls, so she has an open time only once she can be paid.
    await db.insert(schema.hostSettings).values({ userId: anna.id, payoutsReady: true }).onConflictDoUpdate({ target: schema.hostSettings.userId, set: { payoutsReady: true } });
    await db.insert(schema.suggestionDays).values({ viewerId: sam.id, day: today, ruleVersion: 4, madeAt: new Date() });
    await db.insert(schema.suggestionShows).values({ viewerId: sam.id, day: today, place: 1, hostId: anna.id, kept: false });
    if (!SUGGESTIONS_ON) console.log("  suggested hosts are off (SUGGESTIONS_ON): skipped");
    else {
    const suggestedFeed = (await home(sam))?.feed ?? null;
    check(
      "with a suggested host, someone who follows nobody has a feed of its own name: her newest video, marked \"Suggested\"",
      suggestedFeed?.cards.length === 1 && vid(suggestedFeed.cards[0]) === shownIds[0] && mark(suggestedFeed.cards[0]) === POST_WORDS.suggested && suggestedFeed.title === POST_WORDS.feedTitleSuggested && suggestedFeed.rest.length === 0 && suggestedFeed.hosts.join() === handle && suggestedFeed.suggestedHosts?.join() === handle,
      JSON.stringify({ title: suggestedFeed?.title, cards: suggestedFeed?.cards.map((card) => [vid(card), mark(card)]) }),
    );
    const suggestedMore = await asApp(`/api/app/feed?ids=${shownIds.slice(0, 2).join(",")}`, { who: sam });
    check("asked for by number, only her newest video comes, marked the same; the app's own reader takes both answers", (suggestedMore.json as AppFeedMore).cards.map((card) => `${vid(card)} ${mark(card)}`).join() === `${shownIds[0]} ${POST_WORDS.suggested}` && isFeed(suggestedFeed) && isFeedMore(suggestedMore.json));
    check("someone she is not suggested to gets none of them", (await home(ben))?.feed === null && ((await asApp(`/api/app/feed?ids=${shownIds[0]}`, { who: ben })).json as AppFeedMore).cards.length === 0);
    check("nothing in a suggested card says why she is suggested, or names a call", !/people|follow|paid|call with/i.test(JSON.stringify(suggestedFeed?.cards[0] ? mark(suggestedFeed.cards[0]) : null)));
    }
    await db.insert(schema.follows).values({ followerId: sam.id, hostId: anna.id, how: "self" });
    const samHome = await home(sam);
    const feed = samHome?.feed ?? null;
    check("once he follows her she is no longer suggested: no card of hers is marked", Boolean(feed) && feed!.cards.every((card) => !mark(card)) && feed!.suggestedHosts?.length === 0);
    check(
      "a follower's Home has the feed: the first ten cards, newest first, and the numbers of the two that follow",
      feed?.cards.map((card) => vid(card)).join() === shownIds.slice(0, 10).join() && feed.rest.join() === shownIds.slice(10).join() && feed.atATime === 10 && feed.title === POST_WORDS.feedTitle && feed.note === POST_WORDS.feedCookies,
      JSON.stringify({ cards: feed?.cards.length, rest: feed?.rest.length }),
    );
    check(
      "each card names its host by her page, with her name and her price; the hosts whose posts may be seen are named by their pages too",
      Boolean(feed) && feed!.cards.every((card) => card.host.handle === handle && card.host.name === "Anna Postcheck" && card.host.price.includes("5.00")) && feed!.hosts.join() === handle && feed!.available.length === 0,
      JSON.stringify(feed?.cards[0]?.host),
    );
    check("the feed carries its own words: Report, Call now, Book a call, loading, the end, Show more", feed?.report === POST_WORDS.report && feed.callNow === POST_WORDS.feedCallNow && feed.book === POST_WORDS.feedBook && feed.loading === POST_WORDS.feedLoading && feed.end === POST_WORDS.feedEnd && feed.more === POST_WORDS.feedMore);
    const more = await asApp(`/api/app/feed?ids=${feed?.rest.join(",")}`, { who: sam });
    check("the app's own reader takes Home with its feed, and the next cards", isHome(samHome) && isFeed(feed) && isFeedMore(more.json));
    check("the next cards come by their numbers, in the order asked", more.status === 200 && (more.json as AppFeedMore).cards.map((card) => vid(card)).join() === shownIds.slice(10).join(), `${more.status}`);
    const odd = await asApp(`/api/app/feed?ids=${[idOf(2), "not-a-number", "-".repeat(36), idOf(13), idOf(14), idOf(1)].join(",")}`, { who: sam });
    check("what is no post's number is ignored, and a hidden or held post does not come", odd.status === 200 && (odd.json as AppFeedMore).cards.map((card) => vid(card)).join() === [idOf(2), idOf(1)].join(), odd.text.slice(0, 120));
    // A text post of hers (plans/144-text-posts-by-hosts.md), written a minute ago, with the founder's switch for text
    // posts on. The website's feed shows it (part 3); the phone apps are handed none until part 4: an older copy of
    // the app throws its whole Home away when one card is not a video.
    const [words] = await db.insert(schema.textPosts).values({ userId: anna.id, words: "Words the apps are not handed yet", createdAt: new Date(now.getTime() - 60_000) }).returning({ id: schema.textPosts.id });
    await setSwitches({ textPosts: true });
    const withWords = await home(sam);
    const wordsByNumber = await asApp(`/api/app/feed?ids=${[words.id, idOf(2)].join(",")}`, { who: sam });
    check(
      "with a text post of hers and the switch for text posts on, the apps' Home is what it was: the same cards and numbers, every card a video, and the app's own reader takes it",
      isHome(withWords) && isFeed(withWords?.feed) && withWords?.feed?.cards.map((card) => vid(card)).join() === shownIds.slice(0, 10).join() && withWords.feed.rest.join() === shownIds.slice(10).join() && !JSON.stringify(withWords).includes(words.id) && !JSON.stringify(withWords).includes("Words the apps"),
      JSON.stringify({ cards: withWords?.feed?.cards.length, rest: withWords?.feed?.rest.length }),
    );
    const pageWithWords = await page(sam);
    check(
      "asked for by its number, a text post gets no card in the apps; her page in the apps really answers, with her videos as before and nothing of the text post",
      isFeedMore(wordsByNumber.json) && (wordsByNumber.json as AppFeedMore).cards.map((card) => vid(card)).join() === idOf(2) && pageWithWords?.videos?.list.map((video) => video.id).join() === shownIds.join() && !JSON.stringify(pageWithWords).includes(words.id) && !JSON.stringify(pageWithWords).includes("Words the apps"),
    );
    // ---- A copy of the app that knows text posts (part 4): it names version 1.1.0.
    console.log("\nText posts, for a copy of the app that knows them");
    const NEW = "1.1.0";
    const { TEXT_WORDS } = await import("../src/lib/posts/words");
    const { REPORT_WORDS } = await import("../src/lib/safety/report-words");
    const { isPosts, isWriteBox } = await import("../mobile/src/lib/post-rules");
    const { isReportForm } = await import("../mobile/src/lib/room-rules");
    const newHome = async (who: Person) => (await asApp("/api/app/home", { who, version: NEW })).json as AppHome | null;
    const newPage = async (who: Person | null, query = "") => (await asApp(`/api/app/hosts/${handle}${query}`, { who, version: NEW })).json as AppHostPage | null;
    // She has passed the ID check: nobody writes a post without it.
    await db.insert(schema.identityChecks).values({ userId: anna.id, stripeSessionId: `vs_appposts_${RUN}`, status: "verified", adult: true, verifiedName: "Anna Postcheck", checkedAt: now });
    const samNew = await newHome(sam);
    const textCard = samNew?.feed?.cards.find((card) => "text" in card);
    check(
      "a copy that knows text posts gets her text post in the feed, on top (it is the newest), with her videos after it, and the app's own reader takes it",
      isHome(samNew) && isFeed(samNew?.feed) && samNew?.feed?.cards[0] === textCard && Boolean(textCard) && "text" in textCard! && textCard.text.id === words.id && textCard.text.words === "Words the apps are not handed yet" && textCard.host.handle === handle && samNew.feed.cards.length === 10 && samNew.feed.cards.slice(1).map(vid).join() === shownIds.slice(0, 9).join(),
      JSON.stringify(samNew?.feed?.cards.slice(0, 2)).slice(0, 200),
    );
    check("its feed says who has videos, and what the \"…\" is called", samNew?.feed?.videoHosts?.join() === handle && samNew.feed.menu === TEXT_WORDS.menu);
    check("the older copy's feed says neither", withWords?.feed?.videoHosts === undefined && withWords?.feed?.menu === undefined);
    const newByNumber = await asApp(`/api/app/feed?ids=${[words.id, idOf(2)].join(",")}`, { who: sam, version: NEW });
    check("asked for by its number, the text post comes as a card, in the order asked", isFeedMore(newByNumber.json) && (newByNumber.json as AppFeedMore).cards.map(vid).join() === [words.id, idOf(2)].join());
    check("a follower is handed no line to write in; the older copy is not even told of one", samNew?.write === null && withWords !== null && !("write" in withWords));

    const pageForSam = await newPage(sam);
    const listed = pageForSam?.posts?.list ?? [];
    check(
      "her page has her posts in one list: the text post on top, then her videos, six in all, and \"Show more\"",
      isHostPage(pageForSam) && isPosts(pageForSam?.posts) && listed.length === 6 && "text" in listed[0] && listed[0].text.id === words.id && listed.slice(1).every((one) => "video" in one) && listed.slice(1).map((one) => ("video" in one ? one.video.id : "")).join() === shownIds.slice(0, 5).join() && pageForSam?.posts?.next !== null && pageForSam?.posts?.more === POST_WORDS.more,
      JSON.stringify({ n: listed.length, next: pageForSam?.posts?.next }),
    );
    check("to him: \"Report\", no \"Delete\", no line to write in; a guest who is not signed in gets no posts at all", pageForSam?.posts?.report === POST_WORDS.report && pageForSam.posts.remove === null && pageForSam.posts.write === null && pageForSam.posts.own === false && (await newPage(null))?.posts === null);
    const further = await newPage(sam, `?after=${encodeURIComponent(pageForSam?.posts?.next ?? "")}`);
    check("\"Show more\": the same six and the seven that are left, none twice, and the button is gone", isPosts(further?.posts) && further?.posts?.list.length === 13 && new Set(further.posts.list.map((one) => ("text" in one ? one.text.id : one.video.id))).size === 13 && further.posts.next === null);
    check("a place that is no place is read as none", (await newPage(sam, "?after=nonsense"))?.posts?.list.length === 6);
    check("the older copy's page has no such list", pageWithWords !== null && !("posts" in pageWithWords));

    const herPage = await newPage(anna);
    check(
      "to her: the line to write in with her name and the count's numbers, \"Delete\" with its question, and her hidden video in its place",
      isPosts(herPage?.posts) && herPage?.posts?.own === true && isWriteBox(herPage.posts.write) && herPage.posts.write?.ask === TEXT_WORDS.boxEmpty("Anna") && herPage.posts.write.max === 500 && herPage.posts.write.closed === null && herPage.posts.write.idNeeded === null && herPage.posts.write.see === null && herPage.posts.remove?.title === TEXT_WORDS.removeTitle,
      JSON.stringify(herPage?.posts?.write),
    );
    const annaHome = await newHome(anna);
    check("her Home has the line too, with the way to her page", isHome(annaHome) && isWriteBox(annaHome?.write) && annaHome?.write?.see?.handle === handle && annaHome.write.see.label === TEXT_WORDS.seePost);

    // Writing.
    const write = (who: Person | null, body: unknown, version = NEW) => asApp("/api/app/posts/text", { who, body, version });
    const count = async () => (await db.select({ id: schema.textPosts.id }).from(schema.textPosts).where(eq(schema.textPosts.userId, anna.id))).length;
    const before = await count();
    const refusedAddress = await write(anna, { words: "Find my other work at example.com today" });
    check("a post with a web address is not taken, in the website's sentence, and nothing is written", refusedAddress.status === 400 && (refusedAddress.json as Refusal).error.message === TEXT_WORDS.webAddress && (await count()) === before, `${refusedAddress.status}`);
    const refusedEmpty = await write(anna, { words: "   \n " });
    check("nothing written is not taken either", refusedEmpty.status === 400 && (refusedEmpty.json as Refusal).error.message === TEXT_WORDS.nothing && (await count()) === before);
    const pasted = await write(anna, { words: "a".repeat(20_500) });
    check("a paste far too long is refused in the website's sentence, with its length", pasted.status === 400 && (pasted.json as Refusal).error.message === TEXT_WORDS.tooLong(500, 20_500) && (await count()) === before, `${pasted.status} ${(pasted.json as Refusal | null)?.error?.message}`);
    check("what is not words is refused", (await write(anna, { words: 7 })).status === 400 && (await write(anna, {})).status === 400 && (await count()) === before);
    const posted = await write(anna, { words: "Posted from the app.\r\nSecond line." });
    const [fromApp] = await db.select().from(schema.textPosts).where(and(eq(schema.textPosts.userId, anna.id), like(schema.textPosts.words, "Posted from the app.%")));
    check("\"Post\" posts, with the website's sentence, and keeps her line break", posted.status === 200 && (posted.json as { said?: string }).said === TEXT_WORDS.posted && fromApp?.words === "Posted from the app.\nSecond line." && fromApp.state === "shown", `${posted.status} ${posted.text.slice(0, 80)}`);
    check("an older copy of the app may post too: its version only decides what it is sent", (await write(anna, { words: "From an older copy." }, "1.0.0")).status === 200);
    const notHost = await write(sam, { words: "I am no host." });
    check("someone who is not a host is refused, and nothing is written for him", notHost.status === 400 && (await db.select({ id: schema.textPosts.id }).from(schema.textPosts).where(eq(schema.textPosts.userId, sam.id))).length === 0, `${notHost.status}`);
    check("nobody signed in is refused", (await write(null, { words: "Nobody." })).status === 401);
    const fromBrowser = await asBrowser("/api/app/posts/text", { jar: anna.jar, body: { words: "From a browser." } });
    check("a browser with her login cannot post through the apps' address", fromBrowser.status === 403 && refusal(fromBrowser) === "not_the_app");
    const third = await write(anna, { words: "The fourth of today." });
    check("the fourth post in 24 hours is refused, in the website's sentence", third.status === 400 && (third.json as Refusal).error.message === TEXT_WORDS.tooMany(3, 24), `${third.status} ${(third.json as Refusal | null)?.error?.message}`);

    // Reporting a text post.
    const textForm = await asApp(`/api/app/report?textpost=${fromApp.id}`, { who: sam, version: NEW });
    check("the report form opens for a text post, about the post and with no rules link, and the app's own reader takes it", textForm.status === 200 && isReportForm(textForm.json) && (textForm.json as { words: string; rules: unknown }).words === REPORT_WORDS.aboutPost && (textForm.json as { rules: unknown }).rules === null, `${textForm.status}`);
    const reasonKey = (textForm.json as { reasons: { key: string }[] }).reasons[0]?.key;
    const textSent = await asApp("/api/app/report", { who: sam, version: NEW, body: { place: "textpost", id: fromApp.id, reason: reasonKey, text: "Please look at this post." } });
    const [reportRow] = await db.select().from(schema.reports).where(and(eq(schema.reports.reporterId, sam.id), eq(schema.reports.context, "textpost")));
    check("a report about a text post is taken and written down against her, from the place \"textpost\"", textSent.status === 200 && reportRow?.contextId === fromApp.id && reportRow.reportedId === anna.id, `${textSent.status} ${textSent.text.slice(0, 120)}`);
    check("it blocks nobody", (await db.select().from(schema.blocks).where(eq(schema.blocks.blockerId, sam.id))).length === 0);

    // Deleting.
    const remove = (who: Person | null, id: string) => asApp(`/api/app/posts/text/${id}/delete`, { who, body: {}, version: NEW });
    const notHis = await remove(sam, words.id);
    check("\"Delete\" on someone else's post changes nothing", notHis.status === 200 && (notHis.json as { said?: string }).said === TEXT_WORDS.notRemoved && (await db.select().from(schema.textPosts).where(eq(schema.textPosts.id, words.id))).length === 1);
    const removed = await remove(anna, words.id);
    check("she deletes her own post: gone for good, with the website's sentence", removed.status === 200 && (removed.json as { said?: string }).said === TEXT_WORDS.removed && (await db.select().from(schema.textPosts).where(eq(schema.textPosts.id, words.id))).length === 0);
    const kept = await remove(anna, fromApp.id);
    const [keptRow] = await db.select().from(schema.textPosts).where(eq(schema.textPosts.id, fromApp.id));
    check("a post that was reported is no longer shown, and is kept for the founder", kept.status === 200 && (kept.json as { said?: string }).said === TEXT_WORDS.removedKept && keptRow?.state === "withdrawn" && !JSON.stringify(await newPage(sam)).includes(fromApp.id));
    check("what is no post's number is refused", (await remove(anna, "not-a-number")).status === 400 && (await remove(null, words.id)).status === 401);

    // The switch off: a copy that knows text posts gets none, and nobody posts.
    await setSwitches({ textPosts: false });
    const offHome = await newHome(sam);
    const offPage = await newPage(anna);
    check("with the founder's switch off: no text card, no text post on her page, no line to write in, and \"Post\" is refused", Boolean(offHome?.feed?.cards.every((card) => !("text" in card))) && Boolean(offPage?.posts?.list.every((one) => "video" in one)) && offPage?.posts?.write === null && (await newHome(anna))?.write === null && (await write(anna, { words: "While it is off." })).status === 400);
    await db.delete(schema.reports).where(eq(schema.reports.reporterId, sam.id));
    await db.delete(schema.textPosts).where(eq(schema.textPosts.userId, anna.id));
    await db.delete(schema.identityChecks).where(eq(schema.identityChecks.userId, anna.id));
    await setSwitches({ textPosts: rowBefore?.textPosts ?? false });
    const many = await asApp(`/api/app/feed?ids=${[...shownIds, ...shownIds].join(",")}`, { who: sam });
    check("a question for more than ten numbers at once is refused", refusal(many) === "not_valid");
    check("without numbers the question is refused", refusal(await asApp("/api/app/feed", { who: sam })) === "not_valid");
    const notFollowing = await asApp(`/api/app/feed?ids=${shownIds.slice(0, 3).join(",")}`, { who: ben });
    check("nobody gets a card of a host they do not follow by asking for its number", notFollowing.status === 200 && (notFollowing.json as AppFeedMore).cards.length === 0);
    const guestFeed = await asApp(`/api/app/feed?ids=${idOf(1)}`);
    check("a guest is not answered at all", guestFeed.status === 401, `${guestFeed.status} ${refusal(guestFeed)}`);
    await db.insert(schema.blocks).values({ blockerId: anna.id, blockedId: sam.id });
    const blockedHome = await home(sam);
    const blockedMore = await asApp(`/api/app/feed?ids=${shownIds.slice(0, 3).join(",")}`, { who: sam });
    check("with a block between the two the feed is gone, and so are its next cards", (blockedHome?.feed ?? null) === null && (blockedMore.json as AppFeedMore).cards.length === 0);
    await db.delete(schema.blocks).where(eq(schema.blocks.blockerId, anna.id));

    // ---- "Hide" and "Show again"
    const hide = await asApp(`/api/app/posts/${idOf(3)}/hidden`, { who: anna, body: { hidden: true } });
    check("\"Hide\" hides her own video and says so", hide.status === 200 && (hide.json as AppHostingDone).said === POST_WORDS.hiddenDone && (await stateOf(3)) === "hidden", `${hide.status} ${hide.text.slice(0, 100)}`);
    check("a hidden video is gone from her page for others and from the feed", !(await page(sam))?.videos?.list.some((video) => video.id === idOf(3)) && !(await home(sam))?.feed?.cards.some((card) => vid(card) === idOf(3)));
    const show = await asApp(`/api/app/posts/${idOf(3)}/hidden`, { who: anna, body: { hidden: false } });
    check("\"Show again\" shows it again and says so", show.status === 200 && (show.json as AppHostingDone).said === POST_WORDS.shownDone && (await stateOf(3)) === "shown");
    const notHers = await asApp(`/api/app/posts/${idOf(4)}/hidden`, { who: sam, body: { hidden: true } });
    check("someone else's press changes nothing, and is answered like any other", notHers.status === 200 && (await stateOf(4)) === "shown");
    const held = await asApp(`/api/app/posts/${idOf(14)}/hidden`, { who: anna, body: { hidden: false } });
    check("a held video cannot be shown by her", held.status === 200 && (await stateOf(14)) === "held");
    check("a number that is no post's, or no yes-or-no, is refused", refusal(await asApp("/api/app/posts/not-a-number/hidden", { who: anna, body: { hidden: true } })) === "not_valid" && refusal(await asApp(`/api/app/posts/${idOf(4)}/hidden`, { who: anna, body: { hidden: "yes" } })) === "not_valid" && (await stateOf(4)) === "shown");
    const guestHide = await asApp(`/api/app/posts/${idOf(4)}/hidden`, { body: { hidden: true } });
    check("a guest cannot hide anything", guestHide.status === 401 && (await stateOf(4)) === "shown", `${guestHide.status}`);
    await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, anna.id));
    const pausedHide = await asApp(`/api/app/posts/${idOf(4)}/hidden`, { who: anna, body: { hidden: true } });
    check("a paused host cannot hide or show", pausedHide.status !== 200 && (await stateOf(4)) === "shown", `${pausedHide.status} ${refusal(pausedHide)}`);
    await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, anna.id));

    // ---- Post results from the app (plans/161-post-results.md, part 4): the two signals, the numbers under her own posts, "Insights"
    console.log("\nPost results from the app: views, presses, the line under her own posts, and \"Insights\"");
    {
      const numbersOf = async (n: number) => {
        const [row] = await db.select({ views: posts.resultViews, opens: posts.resultOpens }).from(posts).where(eq(posts.id, idOf(n)));
        return `${row?.views}/${row?.opens}`;
      };
      const pressesOf = async (who: Person) => (await db.select({ postId: schema.postPresses.postId }).from(schema.postPresses).where(eq(schema.postPresses.customerId, who.id))).map((row) => row.postId).join();
      const seen = (who: Person | null, ids: unknown) => asApp("/api/app/posts/seen", { who, body: { ids } });
      const pressed = (who: Person | null, id: string) => asApp(`/api/app/posts/${id}/pressed`, { who, body: {} });
      await setSwitches({ postResults: true });

      const first = await seen(sam, [idOf(1), idOf(2), idOf(2), idOf(13), "not-a-number", 7]);
      check("a follower's signal counts one view for each post he can have in his feed, a post named twice once, and none for a hidden one", first.status === 200 && first.text.replace(/\s/g, "").endsWith("{}") && (await numbersOf(1)) === "1/0" && (await numbersOf(2)) === "1/0" && (await numbersOf(13)) === "0/0", `${first.status} ${await numbersOf(1)} ${await numbersOf(2)} ${await numbersOf(13)}`);
      const [stranger, own, guest, noList] = [await seen(ben, [idOf(1)]), await seen(anna, [idOf(1)]), await seen(null, [idOf(1)]), await seen(sam, "all")];
      check("someone who cannot have her post in his feed, and she herself, are answered the same and count nothing; a guest is turned away; what is no list counts nothing", stranger.status === 200 && stranger.text === first.text && own.status === 200 && own.text === first.text && guest.status === 401 && noList.status === 200 && (await numbersOf(1)) === "1/0", `${stranger.status} ${own.status} ${guest.status} ${noList.status} ${await numbersOf(1)}`);
      await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, sam.id));
      const [pausedSeen, pausedPress] = [await seen(sam, [idOf(1)]), await pressed(sam, idOf(1))];
      check("a paused person's view and press are answered the same and not counted", pausedSeen.status === 200 && pausedPress.status === 200 && (await numbersOf(1)) === "1/0" && (await pressesOf(sam)) === "", `${pausedSeen.status} ${pausedPress.status} ${await numbersOf(1)}`);
      await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, sam.id));

      const press = await pressed(sam, idOf(1));
      check("a press on her name counts one \"opened your page\" and leaves the short note of which post it was", press.status === 200 && press.text === first.text && (await numbersOf(1)) === "1/1" && (await pressesOf(sam)) === idOf(1), `${press.status} ${await numbersOf(1)} ${await pressesOf(sam)}`);
      const [strangerPress, ownPress, oddPress, guestPress] = [await pressed(ben, idOf(1)), await pressed(anna, idOf(1)), await pressed(sam, "not-a-number"), await pressed(null, idOf(1))];
      check("a press by someone who cannot have the post in his feed, her own, and one on no post's number count nothing and are answered the same; a guest is turned away", strangerPress.text === first.text && ownPress.text === first.text && oddPress.status === 200 && oddPress.text === first.text && guestPress.status === 401 && (await numbersOf(1)) === "1/1" && (await pressesOf(ben)) === "" && (await pressesOf(anna)) === "", `${await numbersOf(1)}`);

      // The line under her own posts, and "Insights": she needs 5 followers for the lines (R8), so four more follow her.
      const { resultLine } = await import("../src/lib/posts/result-rules");
      const { isInsights } = await import("../mobile/src/lib/insights-rules");
      const pageNew = async (who: Person | null) => (await asApp(`/api/app/hosts/${handle}`, { who, version: NEW })).json as AppHostPage | null;
      const insightsOf = (who: Person | null) => asApp("/api/app/hosting/insights", { who });
      check("with fewer than 5 followers her own page carries no line under a post", (await pageNew(anna))?.posts?.results === undefined && isHostPage(await pageNew(anna)));
      const fans = Array.from({ length: 4 }, (_, at) => ({ id: `appposts-${RUN}-fan-${at}`, name: `Fan ${at} ${RUN}`, email: `appposts-${RUN}-fan-${at}@example.test`, emailVerified: true }));
      await db.insert(schema.user).values(fans);
      made.push(...fans.map((fan) => fan.id));
      await db.insert(schema.follows).values(fans.map((fan, at) => ({ followerId: fan.id, hostId: anna.id, how: "self", createdAt: new Date(now.getTime() - (at + 2) * DAY) })));
      const line = resultLine({ views: 1, opens: 1, requests: 0, newRequests: 0 });
      const [hers, his] = [await pageNew(anna), await pageNew(sam)];
      check("with 5 followers her own page carries the line under the post that has numbers, and under no other; the app's own reader takes the page", Boolean(line) && hers?.posts?.results?.[idOf(1)] === line && hers?.posts?.results?.[idOf(3)] === undefined && isHostPage(hers), JSON.stringify(hers?.posts?.results));
      check("nobody else is handed a line: a follower's view of her page has none", his?.posts !== undefined && his?.posts?.results === undefined && isHostPage(his) && !JSON.stringify(his).includes("opened your page"));

      const insights = await insightsOf(anna);
      const read = insights.json as AppInsights | null;
      check("\"Insights\" answers her, and the app's own reader takes it", insights.status === 200 && isInsights(read), `${insights.status}`);
      check("her followers day by day: 30 days, today's number 5, and the line under the graph", read?.followers.days?.length === 30 && read.followers.days[29].followers === 5 && read.followers.days[0].followers === 0 && read.followers.line === "5 followers" && read.followers.none === null, JSON.stringify([read?.followers.days?.map((day) => day.followers).join(), read?.followers.line]));
      check("\"Share my link\" carries her page's own address, and the requests chart has the same 30 days", read?.share?.label === "Share my link" && read.share.url.endsWith(`/@${handle}`) && read.requests.days.length === 30 && read.requests.days.map((day) => day.label).join() === read.followers.days?.map((day) => day.label).join() && read.requests.total === null && read.requests.dot === "Post", JSON.stringify([read?.share, read?.requests.total, read?.requests.dot]));
      check("her posts are listed with how each did, the newest first", read?.posts[0]?.words === `Video 1 of ${RUN}` && read.posts[0].line === line && read.posts[2]?.line === null && read.noPosts === null, JSON.stringify(read?.posts.slice(0, 3)));
      check("nobody is named in it: no follower's name or account id, and not her own account id", ![sam, ...fans].some((one) => insights.text.includes(one.id) || insights.text.includes(one.name)) && !insights.text.includes(anna.id));

      // Part 5 (plans/161-post-results.md): the one graph, the two orders and her home screen's part, beside the fields an older app reads.
      const { resultParts } = await import("../src/lib/posts/result-rules");
      const { dayOf } = await import("../src/lib/home/rules");
      const twoLines = resultParts({ views: 1, opens: 1, requests: 0, newRequests: 0 });
      check(
        "part 5, with followers and no request: the graph has her followers on each of the same 30 days, no bar, and no word about requests; never a \"0\"",
        read?.graph?.title === "Last 30 days" && read.graph.days.length === 30 && read.graph.days.map((day) => day.label).join() === read.followers.days?.map((day) => day.label).join() && read.graph.days[29].followers === 5 && read.graph.days.every((day) => day.requests === 0 && day.fromPosts === 0 && day.prices === 0 && !day.crowded) && read.graph.followers === read.followers.line && read.graph.requests === null && read.graph.fromPosts === null && read.graph.fromNow === null && read.graph.prices.length === 0 && !/\b0 (requests|from)/.test(JSON.stringify(read.graph)),
        JSON.stringify([read?.graph?.title, read?.graph?.followers, read?.graph?.requests]),
      );
      check(
        "with no post that has a request there is one order only, her newest posts in two lines, and her home screen gets the link and no posts",
        read?.orders?.most === null && read.orders.newest.label === "Newest" && read.orders.newest.posts.length === read.posts.length && read.orders.newest.posts[0]?.words === `Video 1 of ${RUN}` && read.orders.newest.posts[0].requests === twoLines.requests && read.orders.newest.posts[0].views === twoLines.views && twoLines.requests === null && Boolean(twoLines.views) && read.home?.link === "Insights" && read.home.posts.length === 0,
        JSON.stringify([read?.orders?.most, read?.orders?.newest.posts[0], read?.home]),
      );
      check("part 6, with no payment in these days: the line over the graph has no part, never \"0 minutes talked\" or \"$0.00 earned\"", Array.isArray(read?.graph?.totals) && read.graph.totals.length === 0, JSON.stringify(read?.graph?.totals));
      // One request, sent while she was "Available now" and counted for a post; that post has two requests; and her price went up two days ago.
      // And one call she hosted yesterday, 30 minutes together, paid: $60.00, of which $56.76 are hers (pretended).
      const sentAt = new Date(now.getTime() - 5 * MINUTE);
      const startsAt = new Date(Math.floor((now.getTime() + 2 * DAY) / 1000) * 1000);
      const requestKey = randomUUID();
      /** The room of the one paid call this part writes: what it is found by again afterwards. */
      const paidRoom = `appposts-${RUN}-paid`;
      try {
        await db.insert(schema.bookings).values({ hostId: anna.id, customerId: sam.id, startsAt, endsAt: new Date(startsAt.getTime() + 30 * MINUTE), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 3000, totalCents: 6000, freeCancelMinutes: 0, stage: "ran_out", source: "now", requestKey, requestedAt: sentAt, respondBy: new Date(now.getTime() - MINUTE) });
        await db.insert(schema.postRequestDays).values({ hostId: anna.id, day: dayOf(sentAt, "America/New_York"), timeZone: "America/New_York", requests: 1 });
        await db.insert(schema.hostPriceChanges).values({ hostId: anna.id, changedAt: new Date(sentAt.getTime() - 2 * DAY), wasPer15Cents: 2500, nowPer15Cents: 3000, lengthMinutes: 30 });
        await db.update(posts).set({ resultRequests: 2, resultNewRequests: 1 }).where(eq(posts.id, idOf(3)));
        const talkedAt = new Date(now.getTime() - DAY);
        const [talkedCall] = await db.insert(schema.calls).values({ hostId: anna.id, customerId: sam.id, startsAt: talkedAt, endsAt: new Date(talkedAt.getTime() + 30 * MINUTE), roomName: paidRoom, pricePer15Cents: 3000, closedAt: new Date(talkedAt.getTime() + 31 * MINUTE) }).returning({ id: schema.calls.id });
        await db.insert(schema.payments).values({ callId: talkedCall.id, coversFrom: talkedAt, coversUntil: new Date(talkedAt.getTime() + 30 * MINUTE), pricePer15Cents: 3000, bookedCents: 6000, feePercentBps: 490, feeFixedCents: 30, feeForeignCardBps: 150, status: "charged", chargedCents: 6000, chargedAt: new Date(talkedAt.getTime() + 35 * MINUTE), originalFeeCents: 324, originalHostShareCents: 5676, frozenHostSeconds: 1800, frozenCustomerSeconds: 1800, frozenTogetherSeconds: 1800 });
        const busyReply = await insightsOf(anna);
        const busy = busyReply.json as AppInsights | null;
        // The request's own day and the price change's, two days before it, found by their dates on her clock.
        const stamp = (at: Date) => new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "short", day: "numeric" }).format(at);
        const [sentLabel, priceLabel] = [stamp(sentAt), stamp(new Date(sentAt.getTime() - 2 * DAY))];
        const sentDay = busy?.graph?.days.find((day) => day.requests > 0);
        const priceDay = busy?.graph?.days.find((day) => day.prices > 0);
        check(
          "with a request: \"1 request\", \"1 from a post\", \"1 from Available now\", a bar on its day with its part from a post, and the app's own reader takes it",
          isInsights(busy) && busy.graph?.requests === "1 request" && busy.graph.fromPosts === "1 from a post" && busy.graph.fromNow === "1 from Available now" && sentDay?.requests === 1 && sentDay.fromPosts === 1 && sentDay.label === sentLabel && busy.graph.days.filter((day) => day.requests > 0).length === 1 && busy.graph.said.includes("1 from Available now"),
          JSON.stringify([busy?.graph?.requests, busy?.graph?.fromPosts, busy?.graph?.fromNow, sentDay]),
        );
        check(
          "the change of her price: one mark under its day, the line \"… · $50.00 → $60.00 for 30 minutes\", and the same said for a screen reader",
          busy?.graph?.prices.length === 1 && busy.graph.prices[0].line === `${priceLabel} · $50.00 → $60.00 for 30 minutes` && priceDay?.label === priceLabel && busy.graph.prices[0].said.includes("your price changed from $50.00 to $60.00 for 30 minutes") && busy.graph.days.reduce((sum, day) => sum + day.prices, 0) === 1 && busy.graph.said.includes("your price changed"),
          JSON.stringify(busy?.graph?.prices),
        );
        check(
          "\"Most requests\" comes first, with the post that has two requests on top in two lines; her home screen gets that post; the old fields are as they were",
          busy?.orders?.most?.label === "Most requests" && busy.orders.most.posts[0]?.words === `Video 3 of ${RUN}` && busy.orders.most.posts[0].requests === "2 requests · 1 from a new person" && busy.orders.most.posts.length === busy.orders.newest.posts.length && busy.home?.posts.length === 1 && busy.home.posts[0].words === `Video 3 of ${RUN}` && busy.posts[0]?.words === `Video 1 of ${RUN}` && busy.orders.newest.posts[0]?.words === `Video 1 of ${RUN}` && busy.posts.find((post) => post.words === `Video 3 of ${RUN}`)?.line === resultLine({ views: 0, opens: 0, requests: 2, newRequests: 1 }) && busy.requests.total === "1 request" && busy.followers.line === read?.followers.line,
          JSON.stringify([busy?.orders?.most?.posts[0], busy?.home]),
        );
        // (Since plans/171, piece 3u, an amount with its word is also sent as one whole sentence, for a language that
        // puts the word first: `said`, `earnedSaid`, `talkedSaid`. The halves an older app reads are compared as before.)
        const older = (value: unknown) => JSON.stringify(value, (key, kept) => (["said", "earnedSaid", "talkedSaid"].includes(key) ? undefined : kept));
        check(
          "part 6, the line over the graph: \"30 minutes\" + \"talked\" and \"$56.76\" + \"earned\", and the app's own reader takes it",
          isInsights(busy) && older(busy.graph?.totals) === JSON.stringify([{ amount: "30 minutes", word: "talked" }, { amount: "$56.76", word: "earned" }]) && JSON.stringify(busy.graph?.totals?.[0]?.said) === JSON.stringify([{ bold: "30 minutes" }, " talked"]),
          JSON.stringify(busy?.graph?.totals),
        );
        check(
          "part 7, \"People I talked with\": the one who paid, with \"$56.76\", \"30 minutes\" and \"1 call\"; no \"Member\", no way to a screen about him yet, and nothing to show more of",
          isInsights(busy) &&
            older(busy.customers) ===
              JSON.stringify({
                title: "People I talked with",
                orders: { earned: "Most earned", time: "Most time talked" },
                words: { earned: "earned", talked: "talked" },
                rows: [{ key: null, name: sam.name, photoId: null, member: null, earned: "$56.76", talked: "30 minutes", calls: "1 call" }],
                byTime: [0],
                shown: 5,
                showAll: null,
              }),
          JSON.stringify(busy?.customers),
        );
        // A member of hers, at $40.00 a month: on the line only while the apps show memberships at all. And a tip is
        // named behind the "i" only while tips are on for the apps.
        const was = await switches();
        try {
          await setSwitches({ tipsOff: false, appTips: false });
          const noTips = (await insightsOf(anna)).json as AppInsights | null;
          check(
            "the \"i\" at the end of that line: \"About these numbers\" with a line for \"talked\" and one for \"earned\", no word about members, and none about a tip while tips are off for the apps",
            noTips?.graph?.about?.label === "About these numbers" && JSON.stringify(noTips.graph.about.lines) === JSON.stringify(["Talked: 30 minutes in your calls.", "Earned: $56.76 received in these 30 days, after fees."]),
            JSON.stringify(noTips?.graph?.about),
          );
          await setSwitches({ appTips: true });
          const withTips = (await insightsOf(anna)).json as AppInsights | null;
          check("with tips on for the apps it says \"tips included\"", withTips?.graph?.about?.lines[1] === "Earned: $56.76 received in these 30 days, tips included, after fees.", JSON.stringify(withTips?.graph?.about));
        } finally {
          await setSwitches({ tipsOff: was.tipsOff, appTips: was.appTips });
        }
        await db.insert(schema.memberships).values({ hostId: anna.id, customerId: sam.id, status: "active", period: 1, ownPricePer15Cents: 1000, ownMinutes: 60 });
        try {
          await setSwitches({ memberships: "everyone", appMemberships: "on" });
          const withMember = (await insightsOf(anna)).json as AppInsights | null;
          check(
            "with memberships on for the apps: \"1 member\" and \"$40.00 a month\" after the two, and the \"i\" says what a month counts",
            isInsights(withMember) && older(withMember.graph?.totals?.slice(2)) === JSON.stringify([{ amount: "1", word: "member" }, { amount: "$40.00", word: "a month" }]) && withMember.graph?.about?.lines.length === 3 && withMember.graph.about.lines[0] === "Talked: 30 minutes in your calls, members' calls included." && withMember.graph.about.lines[2] === "A month: your member pays $40.00 each month, before fees.",
            JSON.stringify([withMember?.graph?.totals, withMember?.graph?.about]),
          );
          await setSwitches({ appMemberships: "off" });
          const without = (await insightsOf(anna)).json as AppInsights | null;
          check("the word \"Member\" beside her customer only while the apps show memberships", withMember?.customers?.rows[0]?.member === "Member" && without?.customers?.rows[0]?.member === null, JSON.stringify([withMember?.customers?.rows, without?.customers?.rows]));
          check("with memberships off for the apps: no word about members on the line or behind the \"i\"", isInsights(without) && without.graph?.totals?.length === 2 && without.graph.about?.lines.length === 2 && !JSON.stringify(without.graph).includes("member"), JSON.stringify([without?.graph?.totals, without?.graph?.about]));
        } finally {
          // The member first: the switches' row is put back at the very end of the run in any case.
          await db.delete(schema.memberships).where(and(eq(schema.memberships.hostId, anna.id), eq(schema.memberships.customerId, sam.id)));
          await setSwitches({ memberships: was.memberships, appMemberships: was.appMemberships });
        }
        await db.update(schema.user).set({ pausedAt: new Date() }).where(eq(schema.user.id, anna.id));
        const pausedReply = await insightsOf(anna);
        const paused = pausedReply.json as AppInsights | null;
        await db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, anna.id));
        // (Her customer's name stands in "People I talked with", which the founder asked for, and nowhere else.)
        const outsideCustomers = (reply: { json: unknown }) => JSON.stringify({ ...(reply.json as AppInsights), customers: null });
        check(
          "nobody's account id is in the answer with requests, nor in a paused account's, and not her own; no follower is named, and her customer only in \"People I talked with\"",
          ![busyReply, pausedReply].some((reply) => [sam, ...fans].some((one) => reply.text.includes(one.id) || outsideCustomers(reply).includes(one.name)) || fans.some((one) => reply.text.includes(one.name)) || reply.text.includes(anna.id)),
        );
        check("a paused account keeps her customers", paused?.customers?.rows.length === 1);
        // Once the two have talked in a booked call that both were in, his name opens the screen about him: by the
        // very mark her list of people gives him.
        await db.insert(schema.bookings).values({ hostId: anna.id, customerId: sam.id, startsAt: talkedAt, endsAt: new Date(talkedAt.getTime() + 30 * MINUTE), lengthMinutes: 30, breakMinutes: 5, pricePer15Cents: 3000, totalCents: 6000, freeCancelMinutes: 0, stage: "accepted", requestKey: `${requestKey}-talked`, callId: talkedCall.id });
        await db.insert(schema.attendanceEvents).values([anna.id, sam.id].map((who) => ({ provider: "check", providerEventId: `appposts-${RUN}-${who}`, callId: talkedCall.id, type: "participant_joined", participantIdentity: who, providerTime: talkedAt, payload: "{}" })));
        const known = (await insightsOf(anna)).json as AppInsights | null;
        const people = (await asApp("/api/app/contacts", { who: anna })).json as { people?: Array<{ key: string }> } | null;
        const mark = known?.customers?.rows[0]?.key;
        check("a customer she has talked with: his name opens the screen about him, by the mark her list of people gives him, which is not his account id", typeof mark === "string" && mark.length > 0 && !mark.includes(sam.id) && Boolean(people?.people?.some((one) => one.key === mark)), JSON.stringify([mark, people?.people?.map((one) => one.key)]));
        check("and with that mark in it the answer still holds nobody's account id", ![sam.id, anna.id, ...fans.map((one) => one.id)].some((id) => JSON.stringify(known).includes(id)));
        check("a paused account keeps its graph, and her home screen gets no posts", isInsights(paused) && paused.graph?.requests === "1 request" && paused.home?.posts.length === 0 && paused.home.link === "Insights", JSON.stringify(paused?.home));
      } finally {
        // Each step on its own: one that fails does not keep the others from running.
        for (const step of [
          () => db.update(schema.user).set({ pausedAt: null }).where(eq(schema.user.id, anna.id)),
          () => db.update(posts).set({ resultRequests: 0, resultNewRequests: 0 }).where(eq(posts.id, idOf(3))),
          () => db.delete(schema.bookings).where(eq(schema.bookings.requestKey, requestKey)),
          async () => {
            const [paidCall] = await db.select({ id: schema.calls.id }).from(schema.calls).where(eq(schema.calls.roomName, paidRoom));
            if (!paidCall) return;
            await db.delete(schema.payments).where(eq(schema.payments.callId, paidCall.id));
            await db.delete(schema.attendanceEvents).where(eq(schema.attendanceEvents.callId, paidCall.id));
            await db.delete(schema.bookings).where(eq(schema.bookings.callId, paidCall.id));
            await db.delete(schema.calls).where(eq(schema.calls.id, paidCall.id));
          },
          () => db.delete(schema.postRequestDays).where(eq(schema.postRequestDays.hostId, anna.id)),
          () => db.delete(schema.hostPriceChanges).where(eq(schema.hostPriceChanges.hostId, anna.id)),
        ]) await step().catch((error) => check("afterwards: what the check of part 5 wrote is removed", false, String(error).slice(0, 200)));
      }

      const [none, guestInsights] = [await insightsOf(ben), await insightsOf(null)];
      const nobody = none.json as AppInsights | null;
      check("part 5, for someone nobody follows and nobody asked: no graph, no order by requests, and no link or post for the home screen", nobody?.graph === null && nobody.customers === null && nobody.orders?.most === null && nobody.orders.newest.posts.length === 0 && nobody.home?.link === null && nobody.home.posts.length === 0, JSON.stringify([nobody?.graph, nobody?.home]));
      check("someone nobody follows reads \"Nobody follows you yet.\", with no button and no posts; a guest is turned away", none.status === 200 && isInsights(nobody) && nobody.followers.days === null && nobody.followers.none === "Nobody follows you yet." && nobody.share === null && nobody.posts.length === 0 && nobody.noPosts === "No posts yet." && guestInsights.status === 401, `${none.status} ${guestInsights.status}`);
      const [annaHome, benHome] = [await home(anna), await home(ben)];
      check("her Home names \"Insights\", and the app's own reader takes it; someone with no hosting has no such line", annaHome?.hosting?.insights === "Insights" && isHome(annaHome) && (benHome?.hosting ?? null) === null);

      await setSwitches({ postResults: false });
      const [offSeen, offPress, offPage] = [await seen(sam, [idOf(3)]), await pressed(sam, idOf(3)), await pageNew(anna)];
      check("with the founder's switch off nothing is counted, no line is under her posts, and both signals are answered as before", offSeen.status === 200 && offSeen.text === first.text && offPress.text === first.text && (await numbersOf(3)) === "0/0" && (await pressesOf(sam)) === idOf(1) && offPage?.posts?.results === undefined, `${await numbersOf(3)} ${await pressesOf(sam)}`);
      await setSwitches({ postResults: true });
      // Hers again as they were for the checks that follow.
      await db.delete(schema.postPresses).where(inArray(schema.postPresses.hostId, [anna.id]));
      await db.delete(schema.follows).where(inArray(schema.follows.followerId, fans.map((fan) => fan.id)));
    }

    // ---- The slide under a confirmed account
    const hosting = async (who: Person) => (await asApp("/api/app/hosting", { who })).json as AppHosting | null;
    // One slide since plans/205-one-videos-slide.md, under the key of the slide for the hosts she books. (Her channel
    // here has no number of its own on the account, so only her posts are part of it.)
    const slideOf = async (id: string) => (await hosting(anna))?.accounts?.list.find((one) => one.id === id)?.hostVideos ?? null;
    const isOn = async () => (await db.select({ isOn: sources.isOn }).from(sources).where(eq(sources.id, source.id)))[0]?.isOn;
    const slide = await slideOf(youtube.id);
    check("her confirmed YouTube account has the slide, on, with its sentence", slide?.on === true && slide.label === POST_WORDS.slide("YouTube") && JSON.stringify(slide.words) === JSON.stringify([POST_WORDS.slideOn("YouTube")]) && slide.failing === null && (await hosting(anna))?.accounts?.list.every((one) => one.videos === null) === true, JSON.stringify(slide));
    check("an account of a network the founder has not switched on has no slide", (await slideOf(instagram.id)) === null);
    check("the app's own reader takes the Hosting answer with the slide", isHosting(await hosting(anna)) && slide !== null);
    await db.update(sources).set({ failingSince: new Date(Date.now() - 10 * DAY) }).where(eq(sources.id, source.id));
    check("a channel that could not be read for days is said under the slide", (await slideOf(youtube.id))?.failing === POST_WORDS.failing("YouTube"));
    await db.update(sources).set({ failingSince: null }).where(eq(sources.id, source.id));
    await setSwitches({ postsNetworks: [] });
    check("with the founder's switch off, a page and a feed have no videos, nor do the next cards come", (await page(sam))?.videos === null && ((await home(sam))?.feed ?? null) === null && ((await asApp(`/api/app/feed?ids=${idOf(1)}`, { who: sam })).json as AppFeedMore).cards.length === 0);
    await db.update(sources).set({ isOn: false }).where(eq(sources.id, source.id));
    const whileOff = await asApp(`/api/app/hosting/accounts/${youtube.id}/videos-on`, { who: anna, body: {} });
    check("while the founder's switch is off nothing can be switched on, and there is no slide", whileOff.status === 200 && (whileOff.json as AppHostingDone).said === slideWords("gone", "YouTube", youtube.nameKey) && (await isOn()) === false && (await slideOf(youtube.id)) === null, whileOff.text.slice(0, 120));
    await db.update(sources).set({ isOn: true }).where(eq(sources.id, source.id));
    await setSwitches({ postsNetworks: ["youtube"] });
    check("with the founder's switch on again her videos are back", (await page(sam))?.videos?.list.length === 12);

    // ---- A report from a video
    const form = await asApp(`/api/app/report?video=${idOf(5)}`, { who: sam });
    check("the report form opened from a video speaks about the video, promises no block, and names no rules page", form.status === 200 && (form.json as AppReportForm).words === POST_WORDS.aboutVideo && (form.json as AppReportForm).rules === null && (form.json as AppReportForm).reasons.length > 0, `${form.status} ${form.text.slice(0, 120)}`);
    check("a video is named by a post's number and nothing else", refusal(await asApp("/api/app/report?video=anna", { who: sam })) === "not_found");
    const reason = (form.json as AppReportForm).reasons.find((one) => one.key === "other")?.key ?? (form.json as AppReportForm).reasons[0].key;
    const sent = await asApp("/api/app/report", { who: sam, body: { place: "video", id: idOf(5), reason, text: `app posts check ${RUN}` } });
    const [saved] = await db.select().from(schema.reports).where(eq(schema.reports.reporterId, sam.id));
    const blocks = await db.select().from(schema.blocks).where(or(eq(schema.blocks.blockerId, sam.id), eq(schema.blocks.blockedId, sam.id)));
    check("a report from a video is written down about its host, keeps which video it was, and blocks nobody", sent.status === 200 && (sent.json as AppReportSent).receipt === null && saved?.reportedId === anna.id && saved.context === "video" && JSON.parse(saved.snapshot).video?.number === key(5) && blocks.length === 0, `${sent.status} ${sent.text.slice(0, 160)}`);
    const ownVideo = await asApp("/api/app/report", { who: anna, body: { place: "video", id: idOf(5), reason, text: "" } });
    const heldVideo = await asApp("/api/app/report", { who: sam, body: { place: "video", id: idOf(14), reason, text: "" } });
    check("her own video, and a video nobody is shown, cannot be reported", ownVideo.status !== 200 && heldVideo.status !== 200 && (await db.select().from(schema.reports).where(or(eq(schema.reports.reporterId, sam.id), eq(schema.reports.reporterId, anna.id)))).length === 1, `${refusal(ownVideo)} ${refusal(heldVideo)}`);

    // ---- Switching the slide off (last: it removes her videos from Connect)
    check("the slide of an account that is not hers, of a network without videos, or of no account is not found", refusal(await asApp(`/api/app/hosting/accounts/${youtube.id}/videos-off`, { who: sam, body: {} })) === "not_found" && refusal(await asApp(`/api/app/hosting/accounts/${instagram.id}/videos-on`, { who: anna, body: {} })) === "not_found" && refusal(await asApp(`/api/app/hosting/accounts/${randomUUID()}/videos-off`, { who: anna, body: {} })) === "not_found" && (await isOn()) === true);
    const off = await asApp(`/api/app/hosting/accounts/${youtube.id}/videos-off`, { who: anna, body: {} });
    check("switching it off stops her videos, removes them from Connect and says so", off.status === 200 && (off.json as AppHostingDone).said === slideWords("off", "YouTube", youtube.nameKey) && (await isOn()) === false && (await db.select({ id: posts.id }).from(posts).where(eq(posts.userId, anna.id))).length === 0, `${off.status} ${off.text.slice(0, 120)}`);
    const offSlide = await slideOf(youtube.id);
    check("the slide then stands off, and her page and the feed have no videos", offSlide?.on === false && offSlide.words?.length === 0 && (await page(sam))?.videos === null && ((await home(sam))?.feed ?? null) === null);

    // ---- What no answer may hold
    const others = answered.filter((one) => one.who !== anna.id);
    check("a host's account id is in no answer to anyone else", others.length > 10 && others.every((one) => !one.text.includes(anna.id)), others.find((one) => one.text.includes(anna.id))?.path ?? "");
    const feeds = answered.filter((one) => one.path.startsWith("/api/app/feed") || one.path.startsWith("/api/app/posts"));
    check("nothing about a project, a contribution, a diary or a tip is in the answers about videos", feeds.length > 5 && feeds.every((one) => !/project|contribut|diary|\btip/i.test(one.text)));
    check("the network's own number of an account is in no answer", answered.every((one) => !one.text.includes(source.accountKey)));
  } finally {
    // Only what this run made is removed, and the switches' row is put back exactly as it was.
    await switchesBack().catch((error) => check("afterwards: the switches are put back", false, String(error)));
    const ids = made;
    if (ids.length > 0) {
      const step = async (label: string, work: () => Promise<unknown>) => work().catch((error) => check(`afterwards: ${label}`, false, String(error).slice(0, 200)));
      await step("posts", () => db.delete(posts).where(inArray(posts.userId, ids)));
      await step("text posts", () => db.delete(schema.textPosts).where(inArray(schema.textPosts.userId, ids)));
      await step("ID checks", () => db.delete(schema.identityChecks).where(inArray(schema.identityChecks.userId, ids)));
      await step("sources", () => db.delete(sources).where(inArray(sources.userId, ids)));
      await step("reports", () => db.delete(schema.reports).where(or(inArray(schema.reports.reporterId, ids), inArray(schema.reports.reportedId, ids))));
      await step("follows", () => db.delete(schema.follows).where(or(inArray(schema.follows.followerId, ids), inArray(schema.follows.hostId, ids))));
      await step("blocks", () => db.delete(schema.blocks).where(or(inArray(schema.blocks.blockerId, ids), inArray(schema.blocks.blockedId, ids))));
      await step("bio checks", () => db.delete(schema.bioChecks).where(inArray(schema.bioChecks.userId, ids)));
      await step("emails", () => db.delete(schema.emailOutbox).where(like(schema.emailOutbox.to, `appposts-${RUN}-%`)));
      await step("accounts on networks", () => db.delete(schema.socialAccounts).where(inArray(schema.socialAccounts.userId, ids)));
      await step("weekly hours", () => db.delete(schema.weeklyHours).where(inArray(schema.weeklyHours.hostId, ids)));
      await step("suggestion days", () => db.delete(schema.suggestionDays).where(inArray(schema.suggestionDays.viewerId, ids)));
      await step("suggestions", () => db.delete(schema.suggestionShows).where(or(inArray(schema.suggestionShows.viewerId, ids), inArray(schema.suggestionShows.hostId, ids))));
      await step("host calendars", () => db.delete(schema.hostCalendars).where(inArray(schema.hostCalendars.userId, ids)));
      await step("host settings", () => db.delete(schema.hostSettings).where(inArray(schema.hostSettings.userId, ids)));
      await step("profiles", () => db.delete(schema.hostProfiles).where(inArray(schema.hostProfiles.userId, ids)));
      await step("sessions", () => db.delete(schema.session).where(inArray(schema.session.userId, ids)));
      await step("sign-ins", () => db.delete(schema.account).where(inArray(schema.account.userId, ids)));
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
