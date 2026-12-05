import { describe, expect, it } from "vitest";
import { clockOf, NOW_WORDS, nowCardTermsWords, nowPoints } from "./now-words";

/** A sentence in parts, written out as plain words. */
const plain = (parts: ReturnType<typeof nowPoints>[number]) => parts.map((part) => (typeof part === "string" ? part : "bold" in part ? part.bold : "")).join("");

describe("the website's own sentences about \"available now\"", () => {
  it("are the ones its pages had before they were moved here", () => {
    expect(NOW_WORDS.intro).toBe('For calls right away, outside your calendar. People on your page see "Available now" and can ask for a call that starts a minute after you accept. You have 2 minutes to answer each request. You are charged nothing; the customer pays for the time you are both in the call.');
    expect(NOW_WORDS.noPayout("website")).toBe("Finish your payout setup on the Hosting page first.");
    expect(NOW_WORDS.keepOpen("website")).toBe("Keep this page open and in view: closing or leaving it switches this off at once, and so does leaving it hidden behind other tabs for a few minutes.");
    // One slide, with no time to choose (plans/84-available-now-slide.md).
    expect(NOW_WORDS.offWords).toBe('Slide this on when you can take a call right away. Your page then shows "Available now".');
    expect(NOW_WORDS.slide).toBe("Available now");
    // Why it went off without her sliding it: one sentence for the website and one for the app, each naming a request left unanswered first.
    expect(NOW_WORDS.lapsed("website")).toBe("Available now has switched off. That happens when a request is not answered in time, when a call of yours starts, when the connection drops, when this page stays hidden for a few minutes, and when you switch it off somewhere else. You can slide it on again.");
    expect(NOW_WORDS.lapsed("app")).toBe("Available now has switched off. That happens when a request is not answered in time, when a call of yours starts, when you leave the app, when the connection drops, and when you switch it off somewhere else. You can slide it on again.");
    expect(NOW_WORDS.requestsHeading(2)).toBe("Asking for a call now (2)");
    expect(`${NOW_WORDS.answerWithinBefore}${clockOf(65)}${NOW_WORDS.answerWithinAfter}${NOW_WORDS.acceptHint}`).toBe("Answer within 1:05. Accepting starts the call in about a minute and takes you to it.");
    expect(NOW_WORDS.blockSure("Sam", "website")).toBe("Decline this call and block Sam? They will not be able to ask you for a call again. You can undo a block on your account page.");
    expect(`${NOW_WORDS.theyHaveBefore}${clockOf(119)}${NOW_WORDS.theyHaveAfter}${NOW_WORDS.whileWaiting("website")}`).toBe("They have 1:59 to answer. Keep this page open: when they accept, it takes you to the call, which starts about a minute later.");
    expect(NOW_WORDS.asking("Maya")).toBe("Asking Maya…");
  });

  it("the points before asking, for a paid call and a free one", () => {
    const paid = nowPoints({ hostName: "Maya", total: "$40.00", hostToo: true, where: "website" }).map(plain);
    expect(paid).toEqual([
      "Maya has 2 minutes to accept. If they do not, the request ends by itself and nothing is held or charged.",
      "When they accept, the call starts about a minute later. Keep this tab open: it takes you to the call.",
      "You can take the request back for free until it is accepted, and cancel for free until the call starts.",
      "You are a host too: while this request waits, and during the call, nobody can book you at this time.",
      "Nothing is held or charged now. When Maya accepts, $40.00 is held on your card right away. If your bank wants you to approve it, you do that on the call's page.",
      "After the call you are charged for the time you and Maya were both in the call, never more than $40.00. Time only one of you was in is not charged.",
    ]);
    expect(nowPoints({ hostName: "Maya", total: null, hostToo: false, where: "website" })).toHaveLength(3);
    expect(nowCardTermsWords("$40.00")).toBe(
      "I agree that Connect keeps my card for this call, holds up to $40.00 on it when the host accepts, and charges it after the call for the time we were both in it. If I ask for more time during the call, the price of that extra time is held on the same card and charged in the same way. The card is removed once the call is over. Where a 14-day right to cancel applies to me (in the United Kingdom and Europe): I ask for this call to take place as booked, also within those 14 days, and I understand that the right ends once the call has taken place.",
    );
  });
});

describe("the phone app's words", () => {
  const forApp = [
    NOW_WORDS.keepOpen("app"),
    NOW_WORDS.elsewhere("app"),
    NOW_WORDS.noPayout("app"),
    NOW_WORDS.blockSure("Sam", "app"),
    NOW_WORDS.whileWaiting("app"),
    NOW_WORDS.lapsed("app"),
    NOW_WORDS.arrived.title,
    NOW_WORDS.arrived.words,
    ...nowPoints({ hostName: "Maya", total: "$40.00", hostToo: true, where: "app" }).map(plain),
  ];

  it("say that it is on only while the app is open at the front, in the line under the switch", () => {
    expect(NOW_WORDS.keepOpen("app")).toContain("only while");
    expect(NOW_WORDS.keepOpen("app")).toContain("Leaving the app");
  });

  it("speak of no tab, no page to keep open, and no page the app does not have", () => {
    for (const words of forApp) expect(words).not.toMatch(/this tab|this page|Hosting page|account page/);
  });

  it("are about nothing the apps do not have", () => {
    const fixed = (Object.values(NOW_WORDS) as unknown[]).filter((value) => typeof value === "string") as string[];
    for (const words of [...forApp, ...fixed]) expect(words).not.toMatch(/project|contribut|diary|\btips?\b/i);
  });

  it("the box that says a request arrived names nobody", () => {
    expect(NOW_WORDS.arrived.words).toBe("Someone is asking for a call right now. You have 2 minutes to answer.");
  });
});
