import { describe, expect, it } from "vitest";
import { boxEmptySaid, countSaidOf, takenDownSaid, TEXT_POST_WORDS, type PostsSaid } from "./text-post-words";

/**
 * A host's short text posts in her language (plans/171, part 3, piece 3u): the area's English is what the pages
 * and the apps said before, to the letter, and a translation may put its blanks in another order.
 */
describe('the area "posts"', () => {
  it("English is what the pages said before, to the letter", () => {
    expect(boxEmptySaid("Anna Lee")).toBe("What's new, Anna?");
    expect([TEXT_POST_WORDS.post, TEXT_POST_WORDS.seePost]).toEqual(["Post", "See my post"]);
    expect(TEXT_POST_WORDS.posted).toBe("Posted. Your followers see it on their home page.");
    expect([TEXT_POST_WORDS.remove, TEXT_POST_WORDS.removeTitle, TEXT_POST_WORDS.removeNo]).toEqual(["Delete", "Delete this post?", "Keep it"]);
    expect(TEXT_POST_WORDS.removeWords).toBe("It is removed for everyone and cannot be brought back.");
    expect(TEXT_POST_WORDS.removed).toBe("Your post was deleted.");
    expect(TEXT_POST_WORDS.removedKept).toBe("Your post is no longer shown. Our team still has to look at it.");
    expect(TEXT_POST_WORDS.notRemoved).toBe("This made no change. Look at your posts below to see where they stand.");
    expect(TEXT_POST_WORDS.waiting).toBe("Not shown. Our team is looking at this post.");
    expect(TEXT_POST_WORDS.onlyYou).toBe("Only I see this.");
    // The founder's few words stand in the sentence as they were written.
    expect(takenDownSaid("Connect", "advertising another service")).toBe("Removed by Connect: advertising another service");
    // What the phone apps said by themselves when "Post" got no answer.
    expect(TEXT_POST_WORDS.notKnown).toBe("We could not confirm that. Your words are still here. Look at your page before you post again.");
  });

  it("the count beside \"Post\": nothing while nothing is written, then how many are left (red near the end), then how many are over", () => {
    expect(countSaidOf(0, 500, 20)).toBeNull();
    expect(countSaidOf(18, 500, 20)).toEqual({ words: "482 left", red: false });
    expect(countSaidOf(480, 500, 20)).toEqual({ words: "20 left", red: true });
    expect(countSaidOf(499, 500, 20)).toEqual({ words: "1 left", red: true });
    expect(countSaidOf(500, 500, 20)).toEqual({ words: "0 left", red: true });
    expect(countSaidOf(503, 500, 20)).toEqual({ words: "3 over", red: true });
  });

  it("a translation may put the number after its word", () => {
    // A made-up German: "noch" stands before the number, the name before the question.
    const german = { words: { ...TEXT_POST_WORDS, left: "{count, plural, one {noch #} other {noch #}}", over: "{count, plural, one {# zu viel} other {# zu viel}}", boxEmpty: "{name}, was gibt es Neues?", takenDown: "{note} (entfernt von {app})" }, language: "de" } as unknown as PostsSaid;
    expect(countSaidOf(18, 500, 20, german)).toEqual({ words: "noch 482", red: false });
    expect(countSaidOf(503, 500, 20, german)).toEqual({ words: "3 zu viel", red: true });
    expect(boxEmptySaid("Anna Lee", german)).toBe("Anna, was gibt es Neues?");
    expect(takenDownSaid("Connect", "Werbung", german)).toBe("Werbung (entfernt von Connect)");
  });
});
