import type { AppFeed } from "../../../src/lib/app-door/types";
import { HOME_WORDS } from "../../../src/lib/home/home-words";
import { greetingFor, KEPT_DAYS, keptFrom, toKeep } from "./kept-feed-rules";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const card = (n: number, handle = "maya") => ({
  video: {
    id: id(n),
    network: "YouTube",
    words: `Video ${n}`,
    publishedAt: "2026-12-01T10:00:00.000Z",
    hidden: false,
    picture: `/posts/${id(n)}/picture`,
    player: "https://www.youtube-nocookie.com/embed/abcdefghijk?autoplay=1&rel=0",
    address: "https://www.youtube.com/watch?v=abcdefghijk",
    play: `Play: Video ${n}`,
  },
  host: { handle, name: "Maya", photoId: null, price: "$5.00 per 15 minutes" },
});
const feed = (more: Partial<AppFeed> = {}): AppFeed => ({
  title: "New from my hosts",
  note: "A note",
  cards: [card(1), card(2, "ava")],
  rest: [id(3), id(4)],
  atATime: 10,
  hosts: ["maya", "ava"],
  suggestedHosts: [],
  available: ["maya"],
  report: "Report",
  callNow: "Call now",
  book: "Book a call",
  loading: "Loading",
  end: "The end",
  more: "More",
  ...more,
});
const nine = new Date("2026-12-13T09:00:00.000Z");
const hours = (n: number) => new Date(nine.getTime() + n * 3_600_000);

describe("what the phone keeps of a home answer (plans/119)", () => {
  it("keeps the first cards and the words, for the person who asked, with the moment", () => {
    const kept = toKeep("sam", { firstName: "Sam", feed: feed() }, nine);
    expect(kept).toMatchObject({ v: 1, personId: "sam", firstName: "Sam", keptAt: "2026-12-13T09:00:00.000Z" });
    expect(kept?.feed.cards.map((one) => ("text" in one ? one.text.id : one.video.id))).toEqual([id(1), id(2)]);
    expect(kept?.feed.title).toBe("New from my hosts");
  });
  it("leaves out who is available now, the posts that follow, and the list of every host in the feed", () => {
    // "zoe" has a post further down the feed, not among the first cards: her name is not kept.
    const kept = toKeep("sam", { firstName: "Sam", feed: feed({ hosts: ["maya", "ava", "zoe"], suggestedHosts: ["zoe"] }) }, nine);
    expect(kept?.feed.available).toEqual([]);
    expect(kept?.feed.rest).toEqual([]);
    expect(kept?.feed.hosts).toEqual([]);
    expect(kept?.feed.suggestedHosts).toEqual([]);
    expect(JSON.stringify(kept)).not.toContain("zoe");
  });
  it("leaves a host's text posts out: one she deleted since must not come back from what was kept (plans/144, part 4)", () => {
    const words = { text: { id: id(9), words: "Words", publishedAt: "2026-12-01T10:00:00.000Z", takenDown: null, waiting: false }, host: card(1).host };
    const kept = toKeep("sam", { firstName: "Sam", feed: feed({ cards: [words, card(1), words], videoHosts: ["maya"], menu: "More" }) }, nine);
    expect(kept?.feed.cards).toEqual([card(1)]);
    expect(kept?.feed.videoHosts).toEqual([]);
    // A feed of text posts alone keeps nothing: the app then opens as it did before, and waits for the server.
    expect(toKeep("sam", { firstName: "Sam", feed: feed({ cards: [words] }) }, nine)).toBeNull();
    // And a kept copy that holds one is not shown.
    const copy = JSON.stringify({ ...toKeep("sam", { firstName: "Sam", feed: feed() }, nine)!, feed: { ...toKeep("sam", { firstName: "Sam", feed: feed() }, nine)!.feed, cards: [card(1), words] } });
    expect(keptFrom(copy, hours(1))).toBeNull();
  });
  it("keeps nothing when there is no feed, no card, or nobody to keep it for", () => {
    expect(toKeep("sam", { firstName: "Sam", feed: null }, nine)).toBeNull();
    expect(toKeep("sam", { firstName: "Sam" }, nine)).toBeNull();
    expect(toKeep("sam", { firstName: "Sam", feed: feed({ cards: [] }) }, nine)).toBeNull();
    expect(toKeep("", { firstName: "Sam", feed: feed() }, nine)).toBeNull();
  });
});

describe("reading back what was kept (plans/119)", () => {
  const text = JSON.stringify(toKeep("sam", { firstName: "Sam", feed: feed() }, nine));

  it("gives the same feed back the same afternoon", () => {
    const kept = keptFrom(text, hours(6));
    expect(kept?.personId).toBe("sam");
    expect(kept?.firstName).toBe("Sam");
    expect(kept?.feed.cards.map((one) => one.host.handle)).toEqual(["maya", "ava"]);
  });
  it("gives it back until it is seven days old, and not after", () => {
    expect(KEPT_DAYS).toBe(7);
    expect(keptFrom(text, hours(7 * 24))).not.toBeNull();
    expect(keptFrom(text, hours(7 * 24 + 1))).toBeNull();
  });
  it("refuses a copy kept at a moment that has not come yet", () => {
    expect(keptFrom(text, hours(-1))).toBeNull();
  });
  it("refuses what is not a whole kept feed", () => {
    expect(keptFrom("", nine)).toBeNull();
    expect(keptFrom("not json", nine)).toBeNull();
    expect(keptFrom("null", nine)).toBeNull();
    expect(keptFrom("[]", nine)).toBeNull();
    const whole = JSON.parse(text) as Record<string, unknown>;
    for (const broken of [
      { ...whole, v: 2 },
      { ...whole, personId: "" },
      { ...whole, personId: 7 },
      { ...whole, firstName: null },
      { ...whole, keptAt: "yesterday" },
      { ...whole, feed: null },
      { ...whole, feed: { ...(whole.feed as object), cards: [] } },
      { ...whole, feed: { ...(whole.feed as object), cards: [{ ...card(1), video: { ...card(1).video, picture: "https://elsewhere.example/x.jpg" } }] } },
      // Never written by the app: a copy that names someone as available now, or posts to ask for.
      { ...whole, feed: { ...(whole.feed as object), available: ["maya"] } },
      { ...whole, feed: { ...(whole.feed as object), rest: [id(3)] } },
      { ...whole, feed: { ...(whole.feed as object), hosts: ["zoe"] } },
      { ...whole, feed: { ...(whole.feed as object), suggestedHosts: ["zoe"] } },
    ]) {
      expect(keptFrom(JSON.stringify(broken), hours(1))).toBeNull();
    }
  });
});

describe("the greeting over the kept feed", () => {
  it("is the home page's own", () => {
    expect(greetingFor(HOME_WORDS, "Sam", "en")).toBe("Hello, Sam");
    expect(greetingFor(HOME_WORDS, "", "en")).toBe("Hello");
  });
});
