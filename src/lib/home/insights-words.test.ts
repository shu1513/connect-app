import { describe, expect, it } from "vitest";
import { HOST_CARD_WORDS } from "./host-card-words";
import { aboutEarnedSaid, aboutTalkedSaid, callsSaid, chartDaySaid, countSaid, earnedAmount, earnedParts, graphDaySaid, graphTitleSaid, INSIGHTS_WORDS, numberSaid, priceSaid, requestsSaid, showAllSaid, talkedParts, type InsightsSaid } from "./insights-words";
import { LENGTH_WORDS } from "./length-words";
import { say } from "./say";
import { markedEnglish } from "./translated";

/**
 * "Insights" in a person's language (plans/171, part 3, piece 3u): the area's English is what the page and the
 * apps said before, to the letter, and a translation may put its blanks in another order.
 */
describe('the area "insights"', () => {
  it("English is what the page said before, to the letter", () => {
    expect(INSIGHTS_WORDS.title).toBe("Insights");
    expect(graphTitleSaid(30)).toBe("Last 30 days");
    expect(say(INSIGHTS_WORDS.chartTitle, { days: 30 }, "en")).toBe("Requests · last 30 days");
    expect([INSIGHTS_WORDS.about, INSIGHTS_WORDS.dot, INSIGHTS_WORDS.none]).toEqual(["About these numbers", "Post", "No posts yet."]);
    expect([INSIGHTS_WORDS.orderMost, INSIGHTS_WORDS.orderNewest]).toEqual(["Most requests", "Newest"]);
    expect([INSIGHTS_WORDS.customers.title, INSIGHTS_WORDS.customers.byEarned, INSIGHTS_WORDS.customers.byTime]).toEqual(["People I talked with", "Most earned", "Most time talked"]);
    expect([callsSaid(1), callsSaid(9), showAllSaid(23)]).toEqual(["1 call", "9 calls", "Show all 23"]);
  });

  it("a number with its word is one sentence, for one and for more; from 1,000 on the number has its comma", () => {
    expect([countSaid("followers", 1), countSaid("followers", 120)]).toEqual(["1 follower", "120 followers"]);
    expect([countSaid("requests", 1), countSaid("requests", 11)]).toEqual(["1 request", "11 requests"]);
    expect([countSaid("posts", 1), countSaid("posts", 2)]).toEqual(["1 post", "2 posts"]);
    expect([countSaid("fromPosts", 1), countSaid("fromPosts", 14)]).toEqual(["1 from a post", "14 from posts"]);
    expect([countSaid("fromNow", 1), countSaid("fromNow", 6)]).toEqual(["1 from Available now", "6 from Available now"]);
    expect([countSaid("views", 1), countSaid("views", 540)]).toEqual(["1 view", "540 views"]);
    expect([countSaid("fromNew", 1), countSaid("fromNew", 4)]).toEqual(["1 from a new person", "4 from new people"]);
    expect([countSaid("followers", 1200), callsSaid(1200), showAllSaid(1200)]).toEqual(["1,200 followers", "1,200 calls", "Show all 1,200"]);
    // A number drawn alone, at an end of the followers' line: written the reader's way.
    expect([numberSaid(1234, "en"), numberSaid(1234, "de")]).toEqual(["1,234", "1.234"]);
  });

  it("what she talked and what she earned: the amount stands out, its word follows; nothing is said of nothing", () => {
    expect(talkedParts(9.5 * 3600)).toEqual([{ bold: "9 hours 30 minutes" }, " talked"]);
    expect(earnedParts(41250)).toEqual([{ bold: "$412.50" }, " earned"]);
    // Never "0 minutes talked", never "$0.00 earned".
    expect([talkedParts(20), earnedParts(0)]).toEqual([null, null]);
    expect(aboutTalkedSaid(9.5 * 3600)).toBe("Talked: 9 hours 30 minutes in your calls.");
    expect(aboutEarnedSaid(41250, 30)).toBe("Earned: $412.50 received in these 30 days, after fees.");
  });

  it("what she earned in two moneys stands in the place of the one amount, each money added up by itself (plans/182, part 12)", () => {
    // Tom's price was in Australian dollars and is in US dollars now: the money of his price today comes first.
    const toms = [{ currency: "usd", cents: 8000 }, { currency: "aud", cents: 4000 }];
    expect(earnedAmount(toms)).toBe("$80.00 + A$40.00");
    expect(earnedParts(toms)).toEqual([{ bold: "$80.00 + A$40.00" }, " earned"]);
    expect(aboutEarnedSaid(toms, 30)).toBe("Earned: $80.00 + A$40.00 received in these 30 days, after fees.");
    // A host with US dollars alone reads what she always read, whether her cents come as a number or as her one sum.
    expect(earnedParts([{ currency: "usd", cents: 41250 }])).toEqual(earnedParts(41250));
    expect(aboutEarnedSaid([{ currency: "usd", cents: 41250 }], 30)).toBe(aboutEarnedSaid(41250, 30));
    expect([earnedAmount(41250), earnedAmount([{ currency: "aud", cents: 4000 }])]).toEqual(["$412.50", "A$40.00"]);
    // Never an amount that is nothing: not as a whole, and not as one of two.
    expect([earnedAmount(0), earnedAmount([]), earnedParts([]), earnedParts([{ currency: "aud", cents: 0 }])]).toEqual([null, null, null, null]);
    expect(earnedAmount([{ currency: "usd", cents: 0 }, { currency: "aud", cents: 4000 }])).toBe("A$40.00");
  });

  it("a day of the graph, the requests read aloud and a change of her price are what was glued before", () => {
    expect(graphDaySaid("2026-12-12", 120, 3, 2)).toBe("Dec 12: 120 followers, 3 requests, 2 from posts");
    expect(graphDaySaid("2026-12-14", null, 0, 0)).toBeNull();
    expect(chartDaySaid("2026-12-12", 3, 1)).toBe("Dec 12: 3 requests, 1 post");
    expect(requestsSaid(25, 14, 6, [{ day: "2026-12-11", requests: 0, fromPosts: 0 }, { day: "2026-12-12", requests: 3, fromPosts: 2 }])).toBe("Requests, last 2 days: 25, 14 from posts, 6 from Available now. Dec 12: 3 requests, 2 from posts.");
    const price = priceSaid({ day: "2026-12-05", was: "$50.00", now: "$60.00", minutes: 30 });
    expect(price.line).toBe("Dec 5 · $50.00 → $60.00 for 30 minutes");
    expect(price.said).toBe("Dec 5: your price changed from $50.00 to $60.00 for 30 minutes");
    expect(price.sentence).toBe("Dec 5: your price changed from $50.00 to $60.00 for 30 minutes.");
  });

  // A made-up German: the word before its amount, the day after its numbers.
  const german = {
    words: {
      ...INSIGHTS_WORDS,
      earned: "Verdient: <b>{amount}</b>",
      followers: "{count, plural, one {# Follower} other {# Follower}}",
      fromPosts: "{count, plural, one {# aus einem Beitrag} other {# aus Beiträgen}}",
      dayNumbers: "{numbers} ({day})",
      priceLine: "{was} → {now} für {length} · {day}",
    },
    lengths: LENGTH_WORDS,
    row: HOST_CARD_WORDS,
    asked: { askBlock: "{count, plural, one {# Anfrage} other {# Anfragen}}" },
    language: "de",
  } as unknown as InsightsSaid;

  it("a translation may put the blanks in another order, and then the day and the numbers are the reader's", () => {
    expect(earnedParts(41250, german)).toEqual(["Verdient: ", { bold: "$412.50" }]);
    expect(graphDaySaid("2026-12-12", 1200, 3, 2, german)).toBe("1.200 Follower, 3 Anfragen, 2 aus Beiträgen (12. Dez.)");
    expect(priceSaid({ day: "2026-12-05", was: "$50.00", now: "$60.00", minutes: 30 }, german).line).toMatch(/^\$50\.00 → \$60\.00 für .+ · 5\. Dez\.$/);
  });

  it("a sentence that still waits for its translation keeps its English day and its English numbers", () => {
    const waiting = { ...german, words: { ...german.words, dayNumbers: markedEnglish(INSIGHTS_WORDS.dayNumbers) } } as InsightsSaid;
    expect(graphDaySaid("2026-12-12", 1200, 3, 2, waiting)).toBe("Dec 12: 1,200 followers, 3 requests, 2 from posts");
    // The sentence read aloud was not translated in the made-up German at all: it stays whole English.
    expect(priceSaid({ day: "2026-12-05", was: "$50.00", now: "$60.00", minutes: 30 }, german).said).toBe("Dec 5: your price changed from $50.00 to $60.00 for 30 minutes");
  });
});
