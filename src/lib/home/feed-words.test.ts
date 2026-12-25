import { describe, expect, it } from "vitest";
import { FEED_WORDS, friendlyTime } from "./feed-words";
import { SMALL_WORDS } from "./small-words";

/**
 * The feed of posts in a person's language (plans/171, part 3, piece 3u): the area's English is what the pages and
 * the apps said before, to the letter.
 */
describe('the area "feed"', () => {
  it("English is what the pages said before, to the letter", () => {
    expect([FEED_WORDS.title, FEED_WORDS.titleSuggested, FEED_WORDS.suggested]).toEqual(["New from my hosts", "New from hosts I might like", "Suggested"]);
    expect(FEED_WORDS.cookies).toBe("Playing loads the network's own player, which sets its own cookies.");
    expect([FEED_WORDS.book, FEED_WORDS.loading, FEED_WORDS.end]).toEqual(["Book a call", "Loading more…", "That is everything new from your hosts."]);
    expect(FEED_WORDS.menu).toBe("More");
    // What the phone apps said by themselves when a press got no answer.
    expect(FEED_WORDS.notKnown).toBe("We could not confirm that. Pull down to see how things stand.");
  });

  it("when a post was written, in friendly words: minutes and hours are the area \"small\"'s sentences", () => {
    const now = new Date(2026, 11, 17, 15, 0, 0);
    const ago = (ms: number) => new Date(now.getTime() - ms);
    expect(friendlyTime(ago(0), now)).toBe("Just now");
    expect(friendlyTime(ago(60_000), now)).toBe("1 minute ago");
    expect(friendlyTime(ago(59 * 60_000), now)).toBe("59 minutes ago");
    expect(friendlyTime(ago(3_600_000), now)).toBe("1 hour ago");
    expect(friendlyTime(new Date(2026, 11, 16, 16, 0, 0), now)).toBe("23 hours ago");
    expect(friendlyTime(new Date(2026, 11, 16, 15, 0, 0), now)).toBe("Yesterday");
    // From the day before yesterday on, the day itself is written by whoever asked.
    expect(friendlyTime(new Date(2026, 11, 15, 23, 59, 59), now)).toBeNull();
  });

  it("a translation may put the number after its words", () => {
    // A made-up German: "vor" stands before the number.
    const german = { feed: { justNow: "Gerade eben", yesterday: "Gestern" }, small: { ...SMALL_WORDS, minutesAgo: "vor {minutes, plural, one {# Minute} other {# Minuten}}", hoursAgo: "vor {hours, plural, one {# Stunde} other {# Stunden}}" }, language: "de" } as unknown as Parameters<typeof friendlyTime>[2];
    const now = new Date(2026, 11, 17, 15, 0, 0);
    expect(friendlyTime(now, now, german)).toBe("Gerade eben");
    expect(friendlyTime(new Date(2026, 11, 17, 14, 15, 0), now, german)).toBe("vor 45 Minuten");
    expect(friendlyTime(new Date(2026, 11, 17, 14, 0, 0), now, german)).toBe("vor 1 Stunde");
    expect(friendlyTime(new Date(2026, 11, 16, 9, 0, 0), now, german)).toBe("Gestern");
  });
});
