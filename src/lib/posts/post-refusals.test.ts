import { describe, expect, it } from "vitest";
import { say } from "@/lib/home/say";
import { POST_REFUSALS } from "./post-refusals";

/**
 * Why a text post was not posted, in her language (plans/171, part 3, piece 3u): the area's English is what the
 * page and the apps' server said before, to the letter.
 */
describe('the area "posts-refusals"', () => {
  it("English is what was said before, to the letter", () => {
    expect(POST_REFUSALS.nothing).toBe("Write something first.");
    // (What she pasted is counted as it was: "20500", without a comma, as before.)
    expect(say(POST_REFUSALS.tooLong, { max: 500, has: 20_500 }, "en")).toBe("A post can be up to 500 characters. This one has 20500.");
    expect(POST_REFUSALS.webAddress).toBe("Your post was not posted. Posts cannot hold web addresses. If yours has none, check that a space follows every full stop.");
    expect(say(POST_REFUSALS.notAllowed, { app: "Connect" }, "en")).toBe("Your post was not posted. It has words that Connect does not allow. Please take them out and post again.");
    expect(say(POST_REFUSALS.tooMany, { most: 3, hours: 24 }, "en")).toBe("You have posted 3 times in the last 24 hours. Please try again later.");
    // The support address followed the sentence after a space: it stands in the sentence now, at the same place.
    expect(say(POST_REFUSALS.stopped, { supportEmail: "help@example.com" }, "en")).toBe("You cannot post at the moment, because two of your posts were removed. Write to us if you think this is a mistake. help@example.com");
    expect(POST_REFUSALS.notNow).toBe("You cannot post at the moment.");
    expect(POST_REFUSALS.signedOut).toBe("You are not signed in any more. Copy what you wrote, sign in again, and then post it.");
    expect(POST_REFUSALS.wrong).toBe("We could not post that right now. Please try again in a few minutes.");
  });

  it("a translation may put the blanks in another order", () => {
    // A made-up German: the hours first.
    expect(say("In den letzten {hours, plural, one {# Stunde} other {# Stunden}} hast du {most, plural, one {# Mal} other {# Mal}} gepostet." as typeof POST_REFUSALS.tooMany, { most: 3, hours: 24 }, "de")).toBe("In den letzten 24 Stunden hast du 3 Mal gepostet.");
  });
});
