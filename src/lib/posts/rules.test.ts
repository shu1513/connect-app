import { describe, expect, it } from "vitest";
import { afterOf, cardsStill, FEED, feedOrder, type FeedEntry, pagePosts, readAfter, withSuggested } from "./rules";

describe("suggested posts in the feed (C15)", () => {
  const own = (n: number) => Array.from({ length: n }, (_, i) => `o${i + 1}`);
  it("puts one after every four posts of the person's own hosts", () => {
    expect(withSuggested(own(9), ["s1", "s2", "s3"])).toEqual(["o1", "o2", "o3", "o4", "s1", "o5", "o6", "o7", "o8", "s2", "o9"]);
  });
  it("is never more than one card in five", () => {
    const mixed = withSuggested(own(40), ["s1", "s2", "s3", "s4", "s5", "s6"]);
    for (let start = 0; start + 5 <= mixed.length; start += 5) expect(mixed.slice(start, start + 5).filter((id) => id.startsWith("s")).length).toBeLessThanOrEqual(1);
    expect(mixed.filter((id) => id.startsWith("s"))).toHaveLength(6);
  });
  it("adds none to fewer than four own posts", () => {
    expect(withSuggested(own(3), ["s1"])).toEqual(["o1", "o2", "o3"]);
  });
  it("shows the suggested posts alone to a person whose own hosts have nothing new", () => {
    expect(withSuggested([], ["s1", "s2"])).toEqual(["s1", "s2"]);
    expect(withSuggested([], [])).toEqual([]);
  });
  it("keeps three of one host in a page of the finished feed, suggested posts counted in", () => {
    // Seven hosts, newest first: A, B, C three posts each, D four, E, F, G three each. Four suggested posts.
    const sizes: Array<[string, number]> = [["A", 3], ["B", 3], ["C", 3], ["D", 4], ["E", 3], ["F", 3], ["G", 3]];
    let minute = 0;
    const entries = sizes.flatMap(([hostId, n]) => Array.from({ length: n }, (_, i) => ({ id: `${hostId}${i + 1}`, hostId, publishedAt: new Date(Date.UTC(2026, 11, 8, 12, 0) - 60_000 * minute++) })));
    const signs = { available: new Set<string>(), paid: new Set<string>() };
    const mixed = withSuggested(feedOrder(entries, signs, 4), ["s1", "s2", "s3", "s4"]);
    expect(mixed).toHaveLength(26);
    for (let start = 0; start < mixed.length; start += FEED.page) {
      const page = mixed.slice(start, start + FEED.page);
      const most = Math.max(...["A", "B", "C", "D", "E", "F", "G"].map((host) => page.filter((id) => id.startsWith(host)).length));
      expect(most).toBeLessThanOrEqual(FEED.perHostInPage);
    }
    // Without suggested posts the order is what it always was.
    expect(feedOrder(entries, signs, 0)).toEqual(feedOrder(entries, signs));
  });
  it("changes nothing when nothing is suggested", () => {
    expect(withSuggested(own(12), [])).toEqual(own(12));
  });
});

const HOUR = 3_600_000;
const noon = new Date("2026-12-08T12:00:00Z").getTime();
const post = (id: string, hostId: string, hoursAgo: number): FeedEntry => ({ id, hostId, publishedAt: new Date(noon - hoursAgo * HOUR) });
const nobody = { available: new Set<string>(), paid: new Set<string>() };

describe("the order of the feed", () => {
  it("is newest first when nothing else is known", () => {
    expect(feedOrder([post("b", "anna", 5), post("a", "ben", 1), post("c", "cara", 9)], nobody)).toEqual(["a", "b", "c"]);
  });

  it("counts a post as 24 hours newer while its host is available now", () => {
    const posts = [post("new", "ben", 1), post("yesterday", "anna", 20), post("old", "anna", 30)];
    expect(feedOrder(posts, { ...nobody, available: new Set(["anna"]) })).toEqual(["yesterday", "new", "old"]);
  });

  it("counts a post as 12 hours newer when the person had a paid call with its host", () => {
    const posts = [post("new", "ben", 1), post("morning", "anna", 10), post("old", "anna", 20)];
    expect(feedOrder(posts, { ...nobody, paid: new Set(["anna"]) })).toEqual(["morning", "new", "old"]);
  });

  it("adds both signs together", () => {
    const posts = [post("new", "ben", 1), post("older", "anna", 30)];
    expect(feedOrder(posts, { available: new Set(["anna"]), paid: new Set(["anna"]) })).toEqual(["older", "new"]);
  });

  it("gives one host at most three of each ten while another host has a post left", () => {
    const anna = Array.from({ length: 8 }, (_, n) => post(`a${n}`, "anna", n));
    const ben = Array.from({ length: 8 }, (_, n) => post(`b${n}`, "ben", 100 + n));
    const cara = Array.from({ length: 8 }, (_, n) => post(`c${n}`, "cara", 200 + n));
    const order = feedOrder([...anna, ...ben, ...cara], nobody);
    const firstTen = order.slice(0, FEED.page);
    // Nine places: three of each. The tenth cannot be filled within the limit, so the limit goes up by one: the newest post that is left.
    expect(firstTen).toEqual(["a0", "a1", "a2", "b0", "b1", "b2", "c0", "c1", "c2", "a3"]);
    // Every post is in the order exactly once.
    expect([...order].sort()).toEqual([...anna, ...ben, ...cara].map((one) => one.id).sort());
  });

  it("shares the places evenly when the limit of three cannot fill the ten", () => {
    const anna = Array.from({ length: 10 }, (_, n) => post(`a${n}`, "anna", n));
    const ben = Array.from({ length: 10 }, (_, n) => post(`b${n}`, "ben", 100 + n));
    const order = feedOrder([...anna, ...ben, post("c0", "cara", 200)], nobody);
    // Three, three and one; then one more of each in turn. Anna's newer posts do not take all three places that were left.
    expect(order.slice(0, FEED.page)).toEqual(["a0", "a1", "a2", "b0", "b1", "b2", "c0", "a3", "b3", "a4"]);
    expect(new Set(order).size).toBe(21);
  });

  it("shows everything of the only host a person follows, ten by ten", () => {
    const anna = Array.from({ length: 12 }, (_, n) => post(`a${String(n).padStart(2, "0")}`, "anna", n));
    expect(feedOrder(anna, nobody)).toEqual(anna.map((one) => one.id));
  });

  it("ends after the most posts a feed holds", () => {
    const many = Array.from({ length: FEED.most + 20 }, (_, n) => post(`p${n}`, `host${n}`, n));
    expect(feedOrder(many, nobody)).toHaveLength(FEED.most);
  });

  it("answers the same order for the same posts, whatever order they came in", () => {
    const posts = [post("x", "anna", 3), post("y", "ben", 3), post("z", "cara", 3)];
    expect(feedOrder([...posts].reverse(), nobody)).toEqual(feedOrder(posts, nobody));
  });
});

describe("the cards on an open home page (plans/144, part 3)", () => {
  const video = (id: string, host: string) => ({ post: { id }, host: { id: host } });
  const text = (id: string, host: string) => ({ post: { id, text: true as const }, host: { id: host } });
  const ids = (cards: Array<{ post: { id: string } }>) => cards.map((card) => card.post.id);
  /** A newest answer that is full: as many posts as a feed holds, none of them the ones on the screen. */
  const full = Array.from({ length: FEED.most }, (_, n) => `newer${n}`);

  it("keeps a card while the newest answer names its host and knows its post", () => {
    const cards = [video("v1", "anna"), text("t1", "anna"), video("v2", "ben")];
    expect(ids(cardsStill(cards, { hosts: ["anna", "ben"], videoHosts: ["anna", "ben"], suggestedHosts: [], known: ["v1", "t1", "v2"] }))).toEqual(["v1", "t1", "v2"]);
  });
  it("takes away every card of a host who is no longer named", () => {
    const cards = [video("v1", "anna"), text("t1", "anna"), video("v2", "ben")];
    expect(ids(cardsStill(cards, { hosts: ["ben"], videoHosts: ["anna", "ben"], suggestedHosts: [], known: ["v1", "t1", "v2"] }))).toEqual(["v2"]);
  });
  it("takes away a post the newest answer no longer knows, a video or a text post, while the feed is not full", () => {
    const cards = [video("v1", "anna"), text("t1", "anna"), text("t2", "anna")];
    expect(ids(cardsStill(cards, { hosts: ["anna"], videoHosts: ["anna", "ben"], suggestedHosts: [], known: ["t2"] }))).toEqual(["t2"]);
  });
  it("in a full feed keeps a video that is missing, and never a text post that is", () => {
    const cards = [video("v1", "anna"), text("t1", "anna"), text("t2", "anna")];
    expect(ids(cardsStill(cards, { hosts: ["anna"], videoHosts: ["anna", "ben"], suggestedHosts: [], known: [...full.slice(1), "t2"] }))).toEqual(["v1", "t2"]);
  });
  it("in a full feed takes away a missing video of a host who is named for her text posts alone", () => {
    const cards = [video("v1", "anna"), text("t2", "anna"), video("v2", "ben")];
    expect(ids(cardsStill(cards, { hosts: ["anna", "ben"], videoHosts: ["ben"], suggestedHosts: [], known: [...full.slice(1), "t2"] }))).toEqual(["t2", "v2"]);
  });
  it("in a full feed takes away a suggested host's video that is missing", () => {
    expect(cardsStill([video("v1", "cara")], { hosts: ["cara"], videoHosts: ["cara"], suggestedHosts: ["cara"], known: full })).toEqual([]);
  });
});

describe("\"Show more\" on a host's page (the founder, 17 December 2026)", () => {
  const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
  /** Post n was written n minutes before noon: post 1 is the newest. */
  const post = (n: number, minutesAgo = n) => ({ id: id(n), at: new Date(Date.UTC(2026, 11, 17, 12, 0) - minutesAgo * 60_000) });
  const posts = (count: number) => Array.from({ length: count }, (_, n) => post(n + 1));
  const numbers = (list: Array<{ id: string }>) => list.map((one) => Number(one.id.slice(-12)));
  const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, n) => from + n);

  it("shows her first six, and says where to go on", () => {
    const first = pagePosts(posts(35).reverse(), null);
    expect(numbers(first.shown)).toEqual(range(1, 6));
    expect(first.next).toBe(afterOf(post(6)));
  });
  it("brings ten more at each press, to her first post, and then has nowhere to go on", () => {
    const all = posts(35);
    const lengths: number[] = [];
    let view = pagePosts(all, null);
    for (let press = 0; view.next && press < 10; press++) {
      lengths.push(view.shown.length);
      view = pagePosts(all, readAfter(view.next));
    }
    expect(lengths).toEqual([6, 16, 26]);
    expect(numbers(view.shown)).toEqual(range(1, 35));
    expect(view.next).toBeNull();
  });
  it("has no button for six posts or fewer, nor for none", () => {
    expect(pagePosts(posts(6), null).next).toBeNull();
    expect(pagePosts([], null)).toEqual({ shown: [], next: null });
  });
  it("goes on from the right post when the one the list ended at was deleted meanwhile", () => {
    const after = readAfter(afterOf(post(6)));
    const view = pagePosts(posts(35).filter((one) => one.id !== id(6) && one.id !== id(2) && one.id !== id(9)), after);
    expect(numbers(view.shown)).toEqual([1, 3, 4, 5, 7, 8, 10, 11, 12, 13, 14, 15, 16, 17]);
  });
  it("puts a post written meanwhile on top without repeating one below", () => {
    const view = pagePosts([post(0), ...posts(35)], readAfter(afterOf(post(6))));
    expect(numbers(view.shown)).toEqual(range(0, 16));
  });
  it("orders posts of the same moment by their numbers, and a press that ends among them goes on with the right one", () => {
    const same = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => post(n, 5));
    const first = pagePosts(same, null);
    expect(numbers(first.shown)).toEqual([9, 8, 7, 6, 5, 4]);
    expect(numbers(pagePosts(same, readAfter(first.next)).shown)).toEqual([9, 8, 7, 6, 5, 4, 3, 2, 1]);
  });
  it("reads a place from an address strictly", () => {
    expect(readAfter(afterOf(post(3)))).toEqual(post(3));
    expect(readAfter(`1797508800000_${id(3).toUpperCase()}`)?.id).toBe(id(3));
    // A moment further off than the year 9999 is no place: the database cannot read such a year.
    expect(readAfter(`253402300800000_${id(3)}`)).toBeNull();
    expect(readAfter(`99999999999999_${id(3)}`)?.at.getUTCFullYear()).toBe(5138);
    for (const bad of [undefined, null, 16, "", "16", id(3), `x_${id(3)}`, `-5_${id(3)}`, `1797508800000_${id(3)}_x`, "1797508800000_not-a-number", ["1797508800000", id(3)], `1e3_${id(3)}`]) expect(readAfter(bad)).toBeNull();
  });
});
