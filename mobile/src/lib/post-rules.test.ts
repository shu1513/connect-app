import appJson from "../../app.json";
import { APP_ID, cardsNow, isFeed, isFeedCard, isFeedMore, isVideo, isVideos, isVideosSlide, nextIds, PLAYER_BASE, playerMove, playerPage, withMore } from "./post-rules";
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
    expect(cardsNow([card(1, "anna"), mia], full).map((one) => one.video.id)).toEqual([id(1)]);
    // The person follows her now: her card stays, without the word.
    const followed = { cards: [card(1, "anna"), card(7, "mia")], rest: [], hosts: ["anna", "mia"], suggestedHosts: [] };
    expect(cardsNow([card(1, "anna"), mia], followed).map((one) => one.suggested ?? null)).toEqual([null, null]);
    // A server from before part 7 does not say who is suggested: the card's own mark stands.
    expect(cardsNow([mia], { cards: [mia], rest: [], hosts: ["mia"] })[0].suggested).toBe("Suggested");
  });
  it("is refused when the mark is not words", () => {
    expect(isFeedCard({ ...card(1), suggested: true })).toBe(false);
    expect(isFeedCard({ ...card(1), suggested: 1 })).toBe(false);
  });
});
const feed = (more: Record<string, unknown> = {}) => ({ title: "New from your hosts", note: "n", cards: [card(1)], rest: [id(2)], atATime: 10, hosts: ["anna"], available: [], report: "Report", callNow: "Call now", book: "Book a call", loading: "Loading more…", end: "e", more: "Show more", ...more });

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
    expect(after.cards.map((one) => one.video.id)).toEqual([id(1), id(2)]);
    expect(after.rest).toEqual([id(4)]);
  });
  it("keeps on the screen only the cards of hosts the newest answer names", () => {
    const newest = { cards: [card(1, "anna")], rest: [id(2), id(3)], hosts: ["anna"] };
    expect(cardsNow([card(1, "anna"), card(2, "bea"), card(3, "anna")], newest).map((one) => one.video.id)).toEqual([id(1), id(3)]);
    expect(cardsNow([card(1)], { cards: [card(1)], rest: [], hosts: [] })).toEqual([]);
  });
  it("takes a video off the screen that the newest answer no longer knows (its host hid it)", () => {
    // Anna is still named, for her other video: the card of the hidden one must go all the same.
    const newest = { cards: [card(1, "anna")], rest: [id(4)], hosts: ["anna"] };
    expect(cardsNow([card(1, "anna"), card(2, "anna"), card(4, "anna")], newest).map((one) => one.video.id)).toEqual([id(1), id(4)]);
  });
  it("keeps a card that only fell out of a list that is full: its absence then says nothing", () => {
    // A hundred other videos stand before it now (a host became available): the video is still to be seen.
    const full = { cards: [card(1, "anna")], rest: Array.from({ length: 99 }, (_, n) => id(500 + n)), hosts: ["anna"] };
    expect(cardsNow([card(1, "anna"), card(2, "anna")], full).map((one) => one.video.id)).toEqual([id(1), id(2)]);
    // A host who is no longer named still leaves, full list or not.
    expect(cardsNow([card(1, "anna"), card(3, "bea")], full).map((one) => one.video.id)).toEqual([id(1)]);
  });
});
