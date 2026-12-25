import appJson from "../../app.json";
import { APP_ID, cardId, cardsNow, firstWords, friendlyTime, halfInSight, isAnyCard, isFeed, isFeedCard, isFeedMore, isFeedTextCard, isPosts, isTextPost, isVideo, isVideos, isVideosSlide, isWriteBox, nextIds, PLAYER_BASE, playerMove, playerPage, postCount, postLength, withMore } from "./post-rules";
import { TEXT_POST_WORDS, type PostsSaid } from "../../../src/lib/home/text-post-words";
import { reportPlace } from "./room-rules";
import { firstWords as serverFirstWords, lengthOf, readWords } from "../../../src/lib/posts/text-rules";
import { APP_NAME } from "../../../src/lib/home/app-name";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const video = (n: number, more: Record<string, unknown> = {}) => ({
  id: id(n),
  network: "YouTube",
  words: `Video ${n}`,
  publishedAt: "2026-12-01T10:00:00.000Z",
  hidden: false,
  picture: `/posts/${id(n)}/picture`,
  player: "https://www.youtube-nocookie.com/embed/abcdefghijk?autoplay=1&rel=0",
  address: "https://www.youtube.com/watch?v=abcdefghijk",
  play: `Play: Video ${n}`,
  ...more,
});
const card = (n: number, handle = "anna") => ({ video: video(n), host: { handle, name: "Anna", photoId: null, price: "$5.00 for 15 minutes" } });

describe("a suggested card (plans/103, part 7)", () => {
  it("is taken with its mark, without one, and from a server that does not send the mark yet", () => {
    expect(isFeedCard({ ...card(1), suggested: "Suggested" })).toBe(true);
    expect(isFeedCard({ ...card(1), suggested: null })).toBe(true);
    expect(isFeedCard(card(1))).toBe(true);
  });
  it("must be known to the newest answer even when the list is full, and loses its mark once its host is followed", () => {
    const full = { cards: [card(1, "anna")], rest: Array.from({ length: 99 }, (_, n) => id(500 + n)), hosts: ["anna", "mia"], suggestedHosts: ["mia"] };
    const mia = { ...card(7, "mia"), suggested: "Suggested" };
    // Her video is not in the newest answer (she published a newer one, or hid this one): it goes, full list or not.
    expect(cardsNow([card(1, "anna"), mia], full).map(cardId)).toEqual([id(1)]);
    // The person follows her now: her card stays, without the word.
    const followed = { cards: [card(1, "anna"), card(7, "mia")], rest: [], hosts: ["anna", "mia"], suggestedHosts: [] };
    expect(cardsNow([card(1, "anna"), mia], followed).map((one) => ("text" in one ? null : (one.suggested ?? null)))).toEqual([null, null]);
    // A server from before part 7 does not say who is suggested: the card's own mark stands.
    expect(cardsNow([mia], { cards: [mia], rest: [], hosts: ["mia"] })[0]).toMatchObject({ suggested: "Suggested" });
  });
  it("is refused when the mark is not words", () => {
    expect(isFeedCard({ ...card(1), suggested: true })).toBe(false);
    expect(isFeedCard({ ...card(1), suggested: 1 })).toBe(false);
  });
});
const feed = (more: Record<string, unknown> = {}) => ({ title: "New from my hosts", note: "n", cards: [card(1)], rest: [id(2)], atATime: 10, hosts: ["anna"], available: [], report: "Report", callNow: "Call now", book: "Book a call", loading: "Loading more…", end: "e", more: "Show more", ...more });

describe("the app's name for the player", () => {
  it("is the name both stores know the app by", () => {
    expect(appJson.expo.ios.bundleIdentifier).toBe(APP_ID);
    expect(appJson.expo.android.package).toBe(APP_ID);
    expect(PLAYER_BASE).toBe("https://app.connect.mobile/");
  });
});

describe("a video as the server sends it", () => {
  it("is taken whole", () => {
    expect(isVideo(video(1))).toBe(true);
    expect(isVideos({ title: "New from Anna", note: "n", shownFirst: 6, more: "Show more", list: [video(1), video(2)], own: false, report: "Report", hide: "Hide", showAgain: "Show again", hiddenNote: "h" })).toBe(true);
  });
  it("is refused when its own page would be at another site than YouTube", () => {
    expect(isVideo(video(1, { address: "https://elsewhere.example/watch?v=abcdefghijk" }))).toBe(false);
    expect(isVideo(video(1, { address: "https://youtu.be/abcdefghijk" }))).toBe(true);
    // A player this copy of the app does not know (a network that came later) keeps its own address.
    expect(isVideo(video(1, { player: "https://later.example/embed/1", address: "https://later.example/v/1" }))).toBe(true);
  });
  it("is refused hidden for anyone but the host herself", () => {
    const list = { title: "New from Anna", note: "n", shownFirst: 6, more: "Show more", list: [video(1, { hidden: true })], report: null, hide: "Hide", showAgain: "Show again", hiddenNote: "h" };
    expect(isVideos({ ...list, own: true })).toBe(true);
    expect(isVideos({ ...list, own: false })).toBe(false);
    const hiddenCard = { ...card(1), video: video(1, { hidden: true }) };
    expect(isFeed(feed({ cards: [hiddenCard] }))).toBe(false);
    expect(isFeedMore({ cards: [hiddenCard] })).toBe(false);
  });
  it("is refused with a picture that is not its own, or an address that is not https", () => {
    expect(isVideo(video(1, { picture: "https://elsewhere.example/a.jpg" }))).toBe(false);
    expect(isVideo(video(1, { picture: `/posts/${id(2)}/picture` }))).toBe(false);
    expect(isVideo(video(1, { address: "javascript:alert(1)" }))).toBe(false);
    expect(isVideo(video(1, { player: "http://www.youtube-nocookie.com/embed/abcdefghijk?autoplay=1" }))).toBe(false);
    expect(isVideo(video(1, { id: "1" }))).toBe(false);
  });
  it("is taken with a player this copy does not know: that is decided when play is pressed", () => {
    expect(isVideo(video(1, { player: "https://www.instagram.com/p/abc/embed" }))).toBe(true);
  });
  it("a list is refused when one of its videos is not whole", () => {
    expect(isVideos({ title: "t", note: "n", shownFirst: 6, more: "m", list: [video(1), { id: id(2) }], own: true, report: null, hide: "Hide", showAgain: "Show again", hiddenNote: "h" })).toBe(false);
  });
});

describe("the home feed as the server sends it", () => {
  it("is taken whole", () => {
    expect(isFeed(feed())).toBe(true);
    expect(isFeedMore({ cards: [card(2)] })).toBe(true);
    expect(isFeedMore({ cards: [] })).toBe(true);
  });
  it("is refused with a number that is no post's, or a host that is no handle", () => {
    expect(isFeed(feed({ rest: ["1; drop"] }))).toBe(false);
    expect(isFeed(feed({ hosts: ["an na"] }))).toBe(false);
    expect(isFeed(feed({ atATime: 500 }))).toBe(false);
    expect(isFeedMore({ cards: [{ video: video(1), host: { handle: "../x", name: "A", photoId: null, price: "" } }] })).toBe(false);
  });
});

describe("the slide under an account", () => {
  it("is taken whole or not at all", () => {
    expect(isVideosSlide({ label: `Show my new YouTube videos on ${APP_NAME}`, on: true, words: "On.", failing: null })).toBe(true);
    expect(isVideosSlide({ label: "l", on: "yes", words: "w", failing: null })).toBe(false);
  });
});

describe("the player's own small page", () => {
  it("is made only for a player the app knows", () => {
    const page = playerPage("https://www.youtube-nocookie.com/embed/abcdefghijk?autoplay=1&rel=0");
    expect(page).toContain('src="https://www.youtube-nocookie.com/embed/abcdefghijk?autoplay=1&amp;rel=0"');
    expect(page).toContain('referrerpolicy="strict-origin-when-cross-origin"');
    expect(playerPage("https://www.youtube.com/embed/abcdefghijk?autoplay=1")).toBeNull();
    expect(playerPage("https://www.youtube-nocookie.com.evil.example/embed/abcdefghijk?a=1")).toBeNull();
    expect(playerPage('https://www.youtube-nocookie.com/embed/abcdefghijk?a="><script>')).toBeNull();
    expect(playerPage("https://www.instagram.com/p/abc/embed")).toBeNull();
  });
});

describe("where the player's window may go", () => {
  it("stays on its own page and lets the player load its parts", () => {
    expect(playerMove(PLAYER_BASE, true)).toBe("stay");
    expect(playerMove("about:blank", true)).toBe("stay");
    expect(playerMove("https://www.youtube-nocookie.com/embed/abcdefghijk?autoplay=1", false)).toBe("stay");
    // An Android phone does not say which part of the page asks: the player's own site stays either way.
    expect(playerMove("https://www.youtube-nocookie.com/embed/abcdefghijk?autoplay=1", true)).toBe("stay");
    expect(playerMove("https://www.youtube-nocookie.com.evil.example/embed/abcdefghijk", true)).toBe("no");
  });
  it("opens the network's own pages in the phone's browser", () => {
    expect(playerMove("https://www.youtube.com/watch?v=abcdefghijk", true)).toBe("outside");
    expect(playerMove("https://m.youtube.com/watch?v=abcdefghijk", true)).toBe("outside");
    expect(playerMove("https://youtu.be/abcdefghijk", true)).toBe("outside");
  });
  it("opens nothing else anywhere", () => {
    expect(playerMove("https://elsewhere.example/", true)).toBe("no");
    expect(playerMove("https://www.youtube.com.evil.example/", true)).toBe("no");
    expect(playerMove("intent://www.youtube.com/watch#Intent;end", true)).toBe("no");
    expect(playerMove("javascript:alert(1)", false)).toBe("no");
  });
});

describe("how the feed grows", () => {
  it("asks for the next few, never more than ten", () => {
    const rest = Array.from({ length: 25 }, (_, n) => id(n + 1));
    expect(nextIds(rest, 10)).toEqual(rest.slice(0, 10));
    expect(nextIds(rest, 50)).toHaveLength(10);
    expect(nextIds(rest.slice(0, 3), 10)).toHaveLength(3);
  });
  it("puts what came after what is there, none twice, and stops waiting for what was asked", () => {
    const now = { cards: [card(1)], rest: [id(2), id(3), id(4)] };
    // 3 did not come (it may no longer be seen); 1 came again; 9 was never asked for.
    const after = withMore(now, [id(2), id(3)], [card(2), card(1), card(9)]);
    expect(after.cards.map(cardId)).toEqual([id(1), id(2)]);
    expect(after.rest).toEqual([id(4)]);
  });
  it("keeps on the screen only the cards of hosts the newest answer names", () => {
    const newest = { cards: [card(1, "anna")], rest: [id(2), id(3)], hosts: ["anna"] };
    expect(cardsNow([card(1, "anna"), card(2, "bea"), card(3, "anna")], newest).map(cardId)).toEqual([id(1), id(3)]);
    expect(cardsNow([card(1)], { cards: [card(1)], rest: [], hosts: [] })).toEqual([]);
  });
  it("takes a video off the screen that the newest answer no longer knows (its host hid it)", () => {
    // Anna is still named, for her other video: the card of the hidden one must go all the same.
    const newest = { cards: [card(1, "anna")], rest: [id(4)], hosts: ["anna"] };
    expect(cardsNow([card(1, "anna"), card(2, "anna"), card(4, "anna")], newest).map(cardId)).toEqual([id(1), id(4)]);
  });
  it("keeps a card that only fell out of a list that is full: its absence then says nothing", () => {
    // A hundred other videos stand before it now (a host became available): the video is still to be seen.
    const full = { cards: [card(1, "anna")], rest: Array.from({ length: 99 }, (_, n) => id(500 + n)), hosts: ["anna"] };
    expect(cardsNow([card(1, "anna"), card(2, "anna")], full).map(cardId)).toEqual([id(1), id(2)]);
    // A host who is no longer named still leaves, full list or not.
    expect(cardsNow([card(1, "anna"), card(3, "bea")], full).map(cardId)).toEqual([id(1)]);
  });
});

describe("a host's short text posts (plans/144, part 4)", () => {
  const post = (n: number, more: Record<string, unknown> = {}) => ({ id: id(n), words: `Words ${n}`, publishedAt: "2026-12-01T10:00:00.000Z", takenDown: null, waiting: false, ...more });
  const host = (handle = "anna") => ({ handle, name: "Anna", photoId: null, price: "$5.00 for 15 minutes" });
  const text = (n: number, handle = "anna") => ({ text: post(n), host: host(handle) });
  const feedOf = (cards: unknown[], more: Record<string, unknown> = {}) => ({ title: "t", note: "n", cards, rest: [], atATime: 10, hosts: ["anna"], available: [], report: "Report", callNow: "c", book: "b", loading: "l", end: "e", more: "m", ...more });

  it("takes a text post whole, and a text card of the feed", () => {
    expect(isTextPost(post(1))).toBe(true);
    expect(isTextPost({ ...post(1), words: 5 })).toBe(false);
    expect(isTextPost({ ...post(1), id: "1; drop" })).toBe(false);
    expect(isTextPost({ ...post(1), publishedAt: "soon" })).toBe(false);
    expect(isTextPost({ ...post(1), waiting: "no" })).toBe(false);
    // The whole sentence on a post that was taken down (plans/171, piece 3u): sent by a server of today, left out by an earlier one.
    expect(isTextPost(post(1, { takenDown: "advertising", takenDownSaid: "Removed by Connect: advertising" }))).toBe(true);
    expect(isTextPost(post(1, { takenDownSaid: null }))).toBe(true);
    expect(isTextPost(post(1, { takenDown: "advertising", takenDownSaid: 5 }))).toBe(false);
    expect(isFeedTextCard(text(1))).toBe(true);
    expect(isAnyCard(text(1))).toBe(true);
    expect(isAnyCard(card(1))).toBe(true);
    expect(cardId(text(3))).toBe(id(3));
  });
  it("refuses a text card that says more than a feed may hold", () => {
    // A post only she sees is never in a feed; a card is one kind or the other; a text post is never a suggestion.
    expect(isFeedTextCard({ text: post(1, { waiting: true }), host: host() })).toBe(false);
    expect(isFeedTextCard({ text: post(1, { takenDown: "spam" }), host: host() })).toBe(false);
    expect(isAnyCard({ ...text(1), video: video(1) })).toBe(false);
    expect(isAnyCard({ ...text(1), suggested: "Suggested" })).toBe(false);
    expect(isAnyCard({ text: post(1), host: { ...host(), handle: "an na" } })).toBe(false);
    expect(isFeedCard(text(1))).toBe(false);
  });
  it("takes a feed and the next cards with both kinds, and what comes with text posts", () => {
    expect(isFeed(feedOf([text(1), card(2)], { videoHosts: ["anna"], menu: "More" }))).toBe(true);
    expect(isFeed(feedOf([text(1), card(2)]))).toBe(true);
    expect(isFeed(feedOf([text(1)], { videoHosts: ["an na"] }))).toBe(false);
    expect(isFeed(feedOf([text(1)], { menu: 5 }))).toBe(false);
    expect(isFeedMore({ cards: [text(1), card(2)] })).toBe(true);
    expect(isFeedMore({ cards: [{ text: post(1, { waiting: true }), host: host() }] })).toBe(false);
  });
  it("puts more cards of both kinds after what is there, none twice", () => {
    const after = withMore({ cards: [text(1)], rest: [id(2), id(3)] }, [id(2), id(3)], [card(2), text(1), text(3)]);
    expect(after.cards.map(cardId)).toEqual([id(1), id(2), id(3)]);
    expect(after.rest).toEqual([]);
  });
  it("in a full feed keeps a video that is missing, and never a text post that is", () => {
    const full = { cards: [card(1, "anna")], rest: Array.from({ length: 99 }, (_, n) => id(500 + n)), hosts: ["anna"], videoHosts: ["anna"] };
    expect(cardsNow([card(1), card(2), text(3)], full).map(cardId)).toEqual([id(1), id(2)]);
    // While the feed is not full, whatever the newest answer does not know goes, of either kind.
    expect(cardsNow([card(1), card(2), text(3), text(4)], { cards: [card(1), text(4)], rest: [], hosts: ["anna"], videoHosts: ["anna"] }).map(cardId)).toEqual([id(1), id(4)]);
  });
  it("in a full feed takes away a missing video of a host who is named for her text posts alone", () => {
    const full = { cards: [text(1, "anna")], rest: Array.from({ length: 99 }, (_, n) => id(500 + n)), hosts: ["anna", "bea"], videoHosts: ["bea"] };
    expect(cardsNow([text(1, "anna"), card(2, "anna"), card(3, "bea")], full).map(cardId)).toEqual([id(1), id(3)]);
    // A server from before text posts does not say who has videos: every named host then has, as before.
    expect(cardsNow([card(2, "anna")], { ...full, videoHosts: undefined }).map(cardId)).toEqual([id(2)]);
  });

  const box = (more: Record<string, unknown> = {}) => ({ name: "Anna Host", photoId: null, ask: "What's new, Anna?", post: "Post", max: 500, redFrom: 20, left: "left", over: "over", closed: null, idNeeded: null, see: null, ...more });
  it("takes the line she writes in, open, closed, and on Home", () => {
    expect(isWriteBox(box())).toBe(true);
    expect(isWriteBox(box({ closed: "You cannot post at the moment." }))).toBe(true);
    expect(isWriteBox(box({ idNeeded: { line: "Confirm who you are to use this.", button: "Confirm who I am" } }))).toBe(true);
    expect(isWriteBox(box({ see: { label: "See my post", handle: "anna" } }))).toBe(true);
    expect(isWriteBox(box({ see: { label: "See my post", handle: "../admin" } }))).toBe(false);
    expect(isWriteBox(box({ max: 0 }))).toBe(false);
    expect(isWriteBox(box({ ask: null }))).toBe(false);
  });
  const posts = (more: Record<string, unknown> = {}) => ({ title: "New from Anna", note: null, list: [{ text: post(1) }, { video: video(2) }], more: "Show more", next: null, own: false, report: "Report", menu: "More", hide: "Hide", showAgain: "Show again", hiddenNote: "h", waiting: "w", takenDown: "t", onlyYou: "o", remove: null, write: null, ...more });
  const sure = { label: "Delete", title: "Delete this post?", words: "w", yes: "Delete", no: "Keep it" };
  it("takes her posts in one list, for her and for anyone", () => {
    expect(isPosts(posts())).toBe(true);
    expect(isPosts(posts({ next: `1797409297749_${id(1)}` }))).toBe(true);
    expect(isPosts(posts({ own: true, report: null, remove: sure, write: box(), list: [{ text: post(1, { waiting: true }) }, { text: post(2, { takenDown: "spam" }) }, { video: video(3, { hidden: true }) }] }))).toBe(true);
  });
  it("refuses a list that hands anyone else what only she may see or do", () => {
    expect(isPosts(posts({ list: [{ text: post(1, { waiting: true }) }] }))).toBe(false);
    // How each of her own posts did (plans/161, part 4): lines by the post's number, only ever on her own page.
    expect(isPosts(posts({ own: true, report: null, remove: sure, write: box(), results: { [id(1)]: "320 views · 32 opened your page (10%) · 3 requests" } }))).toBe(true);
    expect(isPosts(posts({ own: true, report: null, remove: sure, write: box(), results: {} }))).toBe(true);
    expect(isPosts(posts({ results: { [id(1)]: "320 views" } }))).toBe(false);
    expect(isPosts(posts({ own: true, report: null, remove: sure, write: box(), results: { [id(1)]: 320 } }))).toBe(false);
    expect(isPosts(posts({ list: [{ text: post(1, { takenDown: "spam" }) }] }))).toBe(false);
    expect(isPosts(posts({ list: [{ video: video(1, { hidden: true }) }] }))).toBe(false);
    expect(isPosts(posts({ remove: sure }))).toBe(false);
    expect(isPosts(posts({ write: box() }))).toBe(false);
    expect(isPosts(posts({ next: "/h/other?after=1" }))).toBe(false);
    expect(isPosts(posts({ list: [{ text: post(1), video: video(1) }] }))).toBe(false);
  });

  it("counts her words as the server reads them", () => {
    for (const typed of ["", "   ", "Hello", "  Hello  ", "a\r\nb", "a\n\n\n\n b  \n", "tab\there", "😀😀", "e\u0301", "\u200b", "x\u200by", "line\u2028break", "a".repeat(600)]) expect(postLength(typed)).toBe(lengthOf(readWords(typed)));
  });
  it("names a post by its first words as the website does", () => {
    for (const words of ["Short.", "Two\n\nlines  here", "a".repeat(80), "a".repeat(81), `${"word ".repeat(16)}end`, "😀".repeat(90)]) expect(firstWords(words)).toBe(serverFirstWords(words));
    expect(firstWords("a".repeat(81))).toBe(`${"a".repeat(80)}…`);
  });
  it("says how many are left, red near the end, and how many are over", () => {
    const b = box();
    expect(postCount("", b)).toBeNull();
    expect(postCount("   ", b)).toBeNull();
    expect(postCount("a".repeat(18), b)).toEqual({ words: "482 left", red: false });
    expect(postCount("a".repeat(480), b)).toEqual({ words: "20 left", red: true });
    expect(postCount("a".repeat(500), b)).toEqual({ words: "0 left", red: true });
    expect(postCount("a".repeat(503), b)).toEqual({ words: "3 over", red: true });
    // In the reader's language the count is one whole sentence of the app's own: a made-up German puts the number last.
    const german = { words: { ...TEXT_POST_WORDS, left: "{count, plural, one {noch #} other {noch #}}" }, language: "de" } as unknown as PostsSaid;
    expect(postCount("a".repeat(18), b, german)).toEqual({ words: "noch 482", red: false });
  });
  it("says when a post was written in friendly words", () => {
    const now = new Date(2026, 11, 17, 15, 0, 0);
    const ago = (ms: number) => new Date(now.getTime() - ms);
    expect(friendlyTime(ago(0), now)).toBe("Just now");
    expect(friendlyTime(ago(-90_000), now)).toBe("Just now");
    expect(friendlyTime(ago(60_000), now)).toBe("1 minute ago");
    expect(friendlyTime(ago(59 * 60_000), now)).toBe("59 minutes ago");
    expect(friendlyTime(ago(3_600_000), now)).toBe("1 hour ago");
    expect(friendlyTime(new Date(2026, 11, 16, 16, 0, 0), now)).toBe("23 hours ago");
    expect(friendlyTime(new Date(2026, 11, 16, 15, 0, 0), now)).toBe("Yesterday");
    expect(friendlyTime(new Date(2026, 11, 15, 23, 59, 59), now)).toBeNull();
  });
  it("opens the report form from a text post, named by its number", () => {
    expect(reportPlace({ textpost: id(1) })).toEqual({ place: "textpost", id: id(1) });
    expect(reportPlace({ textpost: "not-a-number" })).toBeNull();
    expect(reportPlace({ textpost: id(1), video: id(2) })).toBeNull();
  });
});

describe("a post of the home feed that counts as seen (plans/161, R1)", () => {
  const view = { top: 100, bottom: 700 };
  it("counts once at least half of the card is inside the page's window", () => {
    expect(halfInSight({ y: 200, height: 300 }, view)).toBe(true);
    // Half of it under the lower edge, and half of it over the upper one: just enough.
    expect(halfInSight({ y: 550, height: 300 }, view)).toBe(true);
    expect(halfInSight({ y: -50, height: 300 }, view)).toBe(true);
    expect(halfInSight({ y: 551, height: 300 }, view)).toBe(false);
    expect(halfInSight({ y: -51, height: 300 }, view)).toBe(false);
    // Out of sight altogether, above and below.
    expect(halfInSight({ y: -400, height: 300 }, view)).toBe(false);
    expect(halfInSight({ y: 900, height: 300 }, view)).toBe(false);
  });

  it("a card taller than twice the window never counts, as on the website; nor does a card or a window with no size", () => {
    expect(halfInSight({ y: -300, height: 1500 }, view)).toBe(false);
    expect(halfInSight({ y: -300, height: 1200 }, view)).toBe(true);
    expect(halfInSight({ y: 200, height: 0 }, view)).toBe(false);
    expect(halfInSight({ y: 200, height: 300 }, { top: 0, bottom: 0 })).toBe(false);
  });
});
