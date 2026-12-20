import { describe, expect, it } from "vitest";
import { HOSTING_WORDS } from "@/lib/profiles/hosting-words";
import { clockOf, endedInBox, NOW_WORDS, nowPoints, payAfterCardTermsMore, payAfterCardTickWords, payAfterOffer, payAfterPoints, payAfterPrice } from "./now-words";
import { APP_NAME } from "@/lib/home/app-name";

/** A sentence in parts, written out as plain words. */
const plain = (parts: ReturnType<typeof nowPoints>[number]) => parts.map((part) => (typeof part === "string" ? part : "bold" in part ? part.bold : "")).join("");

describe("the website's own sentences about \"available now\"", () => {
  it("are the ones its pages had before they were moved here", () => {
    expect(NOW_WORDS.intro).toBe('For calls right away, outside your calendar. People on your page see "Available now" and can ask for a call that starts the moment you accept. You have 2 minutes to answer each request. You are charged nothing; the customer pays for the time you are both in the call.');
    expect(NOW_WORDS.noPayout("website")).toBe("Finish your payout setup on the Hosting page first.");
    expect(NOW_WORDS.keepOpen("website")).toBe(`You stay available as you move around ${APP_NAME} in this tab. Closing the tab switches it off, and so does leaving it hidden behind other tabs for a few minutes.`);
    // One slide, with no time to choose (plans/84-available-now-slide.md).
    expect(NOW_WORDS.offWords).toBe('Slide this on when you can take a call right away. Your page then shows "Available now".');
    expect(NOW_WORDS.slide).toBe("Available now");
    // The small "i" beside the slide on the home page (plans/88-available-now-on-home.md).
    expect(NOW_WORDS.about).toBe("What is Available now?");
    // It names the Hosting page's own button.
    expect(NOW_WORDS.pageHidden).toContain(`"${HOSTING_WORDS.stopHiding}"`);
    // Why it went off without her sliding it: one sentence for the website and one for the app, each naming a request left unanswered first.
    expect(NOW_WORDS.lapsed("website")).toBe("Available now has switched off. That happens when a request is not answered in time, when a call of yours starts, when the connection drops, when this tab stays hidden for a few minutes, and when you switch it off somewhere else. You can slide it on again.");
    expect(NOW_WORDS.lapsed("app")).toBe("Available now has switched off. That happens when a request is not answered in time, when a call of yours starts, when you leave the app, when the connection drops, and when you switch it off somewhere else. You can slide it on again.");
    expect(NOW_WORDS.requestsHeading(2)).toBe("Asking for a call now (2)");
    expect(`${NOW_WORDS.answerWithinBefore}${clockOf(65)}${NOW_WORDS.answerWithinAfter}${NOW_WORDS.acceptHint}`).toBe("Answer within 1:05. Accepting starts the call and takes you to it.");
    expect(NOW_WORDS.blockSure("Sam", "website")).toBe("Decline this call and block Sam? They will not be able to ask you for a call again. You can undo a block on your account page.");
    expect(`${NOW_WORDS.theyHaveBefore}${clockOf(119)}${NOW_WORDS.theyHaveAfter}${NOW_WORDS.whileWaiting("website")}`).toBe("They have 1:59 to answer. Keep this page open: when they accept, the call starts and it takes you there.");
    expect(NOW_WORDS.asking("Maya")).toBe("Asking Maya…");
  });

  it("the points before asking for a free call (a call that costs something has points of its own, below)", () => {
    expect(nowPoints({ hostName: "Maya", hostToo: true, where: "website" }).map(plain)).toEqual([
      "Maya has 2 minutes to accept. If they do not, the request ends by itself and nothing is held or charged.",
      "When they accept, the call starts at once, with your camera and microphone on. Keep this tab open: it takes you to the call.",
      "You can cancel the request for free until it is accepted.",
      "You are a host too: while this request waits, and during the call, nobody can book you at this time.",
    ]);
    expect(nowPoints({ hostName: "Maya", hostToo: false, where: "website" })).toHaveLength(3);
  });
});

describe("a call now that is paid for after the call (plans/85-call-now-pay-after.md)", () => {
  it("the price is shown for 15 minutes and by the minute, with no length and no total", () => {
    expect(payAfterPrice("$20.00", "$1.33")).toBe("$20.00 per 15 minutes ($1.33 a minute). You pay for the minutes you talk.");
    // On the host's side of a request, the sentence is about the customer.
    expect(payAfterPrice("$20.00", "$1.33", "host")).toBe("$20.00 per 15 minutes ($1.33 a minute). The customer pays for the minutes you talk.");
    expect(payAfterOffer("Maya")).toBe("Maya can take a call right away. They answer within 2 minutes and the call starts when they accept. There is no length to choose: the call goes on until one of you ends it.");
    expect(NOW_WORDS.payAfterRequest("$20.00")).toBe("no fixed length, $20.00 per 15 minutes");
  });

  it("the points before asking say that nothing is held, when the bank is asked, and what a no means", () => {
    const points = payAfterPoints({ hostName: "Maya", per15: "$20.00", perMinute: "$1.33", hostToo: true, where: "website" }).map(plain);
    expect(points).toEqual([
      "Maya has 2 minutes to accept. If they do not, the request ends by itself and nothing is charged.",
      "When they accept, the call starts at once, with your camera and microphone on. Keep this tab open: it takes you to the call.",
      "You can cancel the request for free until it is accepted. After that you can end the call at any time.",
      "There is no length to choose. The call goes on until one of you ends it or leaves it, for up to 6 hours. If Maya or you have a booked call coming up, this call ends 2 minutes before it, and the call screen says so from the start.",
      "You are a host too: while this request waits, and during the call, nobody can book you at this time.",
      "Nothing is charged now, and nothing when Maya accepts. Your card is saved and checked. A prepaid card cannot be used for a call now.",
      "You pay $20.00 per 15 minutes ($1.33 a minute) for the time you and Maya were both in the call. Time only one of you was in is not charged.",
      "Your bank is asked during the call: for the first 15 minutes shortly before they are over (for the first 75 minutes, with a card that has already paid for calls now), and then for each further hour shortly before it is over. Your bank may show a whole part as pending for about a day. What is charged, after the call, is only the minutes you talked.",
      "If your bank says no, the call ends when the part it is in is over, about 2 minutes later. You then owe for the minutes you talked, and until that is paid you cannot ask for or book a new call.",
    ]);
    // The app has no tab.
    expect(payAfterPoints({ hostName: "Maya", per15: "$20.00", perMinute: "$1.33", hostToo: false, where: "app" }).map(plain).join(" ")).not.toMatch(/\btab\b/);
  });

  it("the words beside a phone app's tick box say what the customer agrees to: the card is saved, no hold beforehand, asked in parts, owing after a no", () => {
    const words = payAfterCardTickWords("$20.00", "$1.33");
    expect(words.startsWith("I allow ")).toBe(true);
    expect(words).toContain("to save this card for my future calls.");
    expect(words).toContain('I can remove it at any time under "Your cards" in my account.');
    expect(words).toContain("Nothing is held on it when I ask or when the host accepts.");
    expect(words).toContain("$20.00 per 15 minutes ($1.33 a minute) for the time we were both in it");
    expect(words).toContain("the first 15 minutes, or the first 75 minutes with a card that has already paid for calls now as section 4a.5 of the Payment Terms says, then each further hour");
    expect(words).toContain("If a payment does not go through, I owe that amount, and I cannot ask for or book a new call until it is paid.");
    expect(words).toContain("14-day right to cancel");
    // Nothing of the wording before, under which the card was one of that call only.
    expect(words).not.toContain("keeps my card for this call");
    // With every place for a card taken, the card is not saved, and the words do not say that it is.
    const full = payAfterCardTickWords("$20.00", "$1.33", true);
    expect(full).toContain("keeps my card for this call, and removes it once the call is over");
    expect(full).not.toContain("to save this card");
    expect(full).toContain("If a payment does not go through, I owe that amount");
  });

  it('with no tick box (plans/151, part 5): "Card terms" names the button, the card and the price by the minute', () => {
    const typed = payAfterCardTermsMore("$20.00", "$1.33", "new");
    expect(typed.startsWith('By pressing "Call now" you allow ')).toBe(true);
    expect(typed).toContain("to save this card for your future calls and to charge it $1.33 a minute ($20.00 per 15 minutes) for the time you and the host are both in the call.");
    const saved = payAfterCardTermsMore("$20.00", "$1.33", { label: "Visa ending 4242" });
    expect(saved).toContain("to charge your Visa ending 4242 $1.33 a minute ($20.00 per 15 minutes) for the time you and the host are both in the call.");
    expect(saved).not.toContain("save this card");
    for (const words of [typed, saved]) {
      expect(words).toContain("Nothing is held on it when you ask or when the host accepts.");
      expect(words).toContain("the first 15 minutes, or the first 75 minutes with a card that has already paid for calls now as section 4a.5 of the Payment Terms says, then each further hour");
      expect(words).toContain("also for a part your bank was not asked about during the call");
      expect(words).toContain("If a payment does not go through, you owe that amount, and you cannot ask for or book a new call until it is paid.");
      expect(words).toContain('You can remove the card at any time under "Your cards" in your account.');
      expect(words).toContain("14-day right to cancel");
    }
    // One short line stays in view, under the price.
    expect(NOW_WORDS.nothingNow).toBe("Nothing is charged now. Your card is charged after the call.");
  });

  it("a request that ended at its card is said in the box as a whole sentence", () => {
    expect(endedInBox("your card could not be checked; please ask again with another card")).toBe("Your card could not be checked; please ask again with another card.");
    // The prepaid refusal is long where it is kept, and short in the box.
    expect(endedInBox("a prepaid card cannot be used for a call now, because a call now is paid for after the call; please ask again with a credit or debit card, or book a call for a set time")).toBe("A prepaid card cannot be used for a call now. Use a credit or debit card.");
    expect(endedInBox("the host can no longer be booked.")).toBe("The host can no longer be booked.");
    expect(endedInBox(null)).toBe("Your request could not be sent. Please try again.");
  });

  it("the host is told beforehand that she carries the loss, and about the fixed fee on every payment (decisions 11 and 18)", () => {
    expect(NOW_WORDS.payAfterHost).toBe(
      "A call now is paid for after the call. The customer's card is checked shortly before the first 15 minutes are over, and then shortly before each further hour is over. A card that has already paid for calls now, with nothing owed and nothing disputed, is first checked shortly before the first 75 minutes are over. If a check fails, the call ends and you are not paid for the part of the call that check was for, unless the customer pays afterwards; until they pay, they cannot ask for or book a new call. So the most you can lose is about an hour and a quarter.",
    );
    expect(NOW_WORDS.payAfterHostFee).toContain("the fixed card fee is taken from your share for every payment");
    expect(NOW_WORDS.payAfterHostFee).toContain("up to 15 minutes is one payment, a call of up to 75 minutes is two (one, with a card that is first checked after 75 minutes), and each further hour is one more.");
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
    ...nowPoints({ hostName: "Maya", hostToo: true, where: "app" }).map(plain),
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
