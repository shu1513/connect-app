import appJson from "../../app.json";
import { APP_ID, cardsNow, isFeed, isFeedMore, isVideo, isVideos, isVideosSlide, nextIds, PLAYER_BASE, playerMove, playerPage, withMore } from "./post-rules";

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
  watch: "Watch on YouTube",
  ...more,
});
const card = (n: number, handle = "anna") => ({ video: video(n), host: { handle, name: "Anna", photoId: null, price: "$5.00 for 15 minutes" } });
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
    expect(isVideosSlide({ label: "Show my new YouTube videos on Connect", on: true, words: "On.", failing: null })).toBe(true);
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
    expect(cardsNow([card(1, "anna"), card(2, "bea"), card(3, "anna")], ["anna"]).map((one) => one.video.id)).toEqual([id(1), id(3)]);
    expect(cardsNow([card(1)], [])).toEqual([]);
  });
});
