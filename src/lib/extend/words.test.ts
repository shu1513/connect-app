import { describe, expect, it } from "vitest";
import { CARD_TERMS_WORDS } from "@/lib/home/card-terms-words";
import { blanksOf } from "@/lib/home/say";
import { sentencesOf, translated } from "@/lib/home/translated";
import { MORE_TIME_REFUSALS } from "./refusal-words";
import { minutesProblem } from "./rules";
import { addedSaid, asksSaid, canBeAsked, choiceSaid, endedSaid, ENGLISH_MORE_TIME, MORE_TIME_TERMS, MORE_TIME_WORDS, otherRangeSaid, shownFor, smallSaid, typedSaid, waitingSaid, wayOf, type MoreTimeSaid } from "./words";

const free = { fits: 60, pricePer15Cents: 0 };
const paid = { fits: 60, pricePer15Cents: 2000 };
const member = { fits: 60, pricePer15Cents: 2000, membershipCovers: 10 };
const E = ENGLISH_MORE_TIME;

describe("how a request for more time would be paid", () => {
  it("costs nothing on a free call", () => {
    expect(wayOf(free, 10)).toBe("free");
    // Beside the number typed on the website: no price in brackets.
    expect(typedSaid(E, free, 10)).toBe("minutes");
    expect(shownFor(free, 10)).toBeUndefined();
  });
  it("is paid by card on a paid call, at the call's price for those minutes", () => {
    expect(wayOf(paid, 10)).toBe("card");
    expect(typedSaid(E, paid, 10)).toBe("minutes ($13.33)");
    // Nothing is sent back for a call that was not booked with a membership.
    expect(shownFor(paid, 10)).toBeUndefined();
  });
  it("is paid from the membership when it covers the whole request, and wholly by card when it does not", () => {
    expect(wayOf(member, 10)).toBe("membership");
    expect(shownFor(member, 10)).toEqual({ paidFrom: "membership" });
    expect(typedSaid(E, member, 10)).toBe("minutes (from your membership)");
    expect(wayOf(member, 15)).toBe("card");
    expect(shownFor(member, 15)).toEqual({ paidFrom: "card", priceCents: 2000 });
    expect(typedSaid(E, member, 15)).toBe("minutes ($20.00 by card)");
  });
  it("says only \"minutes\" beside a typed number that cannot be asked for", () => {
    expect(typedSaid(E, paid, null)).toBe("minutes");
    expect(typedSaid(E, member, null)).toBe("minutes");
  });
  it("cannot be asked for by card when it would cost less than a card can be charged (only at a price under $1.50)", () => {
    const cheap = { fits: 60, pricePer15Cents: 100 };
    expect([5, 7, 8, 15].map((minutes) => canBeAsked(cheap, minutes))).toEqual([false, false, true, true]);
    expect(canBeAsked(paid, 5)).toBe(true);
    expect(canBeAsked(free, 5)).toBe(true);
    // From a membership's month no card is charged, so the small number stays; by card it does not.
    expect(canBeAsked({ ...cheap, membershipCovers: 5 }, 5)).toBe(true);
    expect(canBeAsked({ ...cheap, membershipCovers: 5 }, 6)).toBe(false);
  });
});

describe("the sentences of more time", () => {
  it("writes each button with its price and how it is paid", () => {
    expect(choiceSaid(E, free, 5)).toBe("+5 min");
    expect(choiceSaid(E, paid, 5)).toBe("+5 min $6.67");
    expect(choiceSaid(E, member, 5)).toBe("+5 min · from your membership");
    expect(choiceSaid(E, member, 15)).toBe("+15 min · $20.00 by card");
    // In the call's own money (plans/182, part 6).
    expect(choiceSaid(E, { ...paid, currency: "aud" }, 5)).toBe("+5 min A$6.67");
    expect(choiceSaid(E, { ...member, currency: "aud" }, 15)).toBe("+15 min · A$20.00 by card");
    expect(choiceSaid(E, { ...member, currency: "aud" }, 5)).toBe("+5 min · from your membership");
  });
  it("says under the choices how it is paid, and how much fits when that is less than an hour", () => {
    expect(smallSaid(E, free)).toBe("The host is asked right away.");
    expect(smallSaid(E, paid)).toBe("The price is held on your card when you ask, and let go if the host says no.");
    expect(smallSaid(E, { ...paid, fits: 7 })).toBe("You can add up to 7 more minutes. The price is held on your card when you ask, and let go if the host says no.");
    expect(smallSaid(E, member)).toMatch(/^Up to 10 more minutes are taken from your membership time/);
    expect(smallSaid(E, { ...member, membershipCovers: 0 })).toMatch(/^Your membership time does not cover more time on this call/);
    // The two long sentences of a member's call, to the letter.
    expect(smallSaid(E, member)).toBe(
      "Up to 10 more minutes are taken from your membership time, and are back if the host says no. A longer request is paid by card, all of it: the price is held on your membership's card when you ask, and let go if the host says no.",
    );
    expect(smallSaid(E, { ...member, fits: 20, membershipCovers: 0 })).toBe(
      "You can add up to 20 more minutes. Your membership time does not cover more time on this call, so it is paid by card: the price is held on your membership's card when you ask, and let go if the host says no.",
    );
  });
  it("says which numbers can be typed in the phone app, in words that name no way of paying", () => {
    expect(otherRangeSaid(E, 5, 40)).toBe("Enter a whole number of minutes from 5 to 40.");
    expect(otherRangeSaid(E, 11, 60)).toBe("Enter a whole number of minutes from 11 to 60.");
    expect(otherRangeSaid(E, 5, 5)).toBe("The only number of minutes you can enter is 5.");
    expect(otherRangeSaid(E, 5, 40)).not.toMatch(/membership|card/i);
  });
  it("says where a request stands and what became of it", () => {
    expect(waitingSaid(E, 10, "Maya")).toBe("Asked for 10 more minutes. Waiting for Maya.");
    expect(endedSaid(E, "declined", "Maya")).toBe("Maya cannot add time now. The call ends as booked.");
    expect(endedSaid(E, "ran_out", "Maya")).toBe("Maya did not answer in time. The call ends as booked.");
    expect(endedSaid(E, "failed", "Maya")).toBe("The time could not be added. The call ends as booked.");
    expect(asksSaid(E, "Sam", 10, 1333)).toBe("Sam asks for 10 more minutes ($13.33 more).");
    expect(asksSaid(E, "Sam", 5, 0)).toBe("Sam asks for 5 more minutes.");
    // In the call's own money (plans/182, part 6); US dollars, said or not, read as always.
    expect(asksSaid(E, "Sam", 10, 1333, "aud")).toBe("Sam asks for 10 more minutes (A$13.33 more).");
    expect(asksSaid(E, "Sam", 10, 1333, "usd")).toBe("Sam asks for 10 more minutes ($13.33 more).");
    expect(addedSaid(E, 10)).toBe("10 minutes added.");
  });
  it("counts one minute as one", () => {
    expect(waitingSaid(E, 1, "Maya")).toBe("Asked for 1 more minute. Waiting for Maya.");
    expect(asksSaid(E, "Sam", 1, 0)).toBe("Sam asks for 1 more minute.");
  });
});

describe("the three words objects of more time (plans/171, piece 2m)", () => {
  const all = { "more-time": MORE_TIME_WORDS, "more-time-terms": MORE_TIME_TERMS, "more-time-refusals": MORE_TIME_REFUSALS };

  it("are sentences only, and none of them is empty", () => {
    for (const [area, object] of Object.entries(all)) {
      const sentences = sentencesOf(object);
      expect(sentences, area).toHaveLength(Object.keys(object).length);
      for (const one of sentences) expect(one.english.trim(), `${area}: ${one.name}`).not.toBe("");
    }
  });

  it("an amount of money is always a blank, never written into a sentence", () => {
    for (const object of Object.values(all)) for (const one of sentencesOf(object)) expect(one.english, one.name).not.toMatch(/\$\d/);
  });

  it("what more time costs stands only among the terms: the bar's own area names no price, no card and no membership", () => {
    for (const one of sentencesOf(MORE_TIME_WORDS)) {
      expect(blanksOf(one.english), one.name).not.toContain("price");
      // ("Checking your card…" says what the screen is doing, not what is agreed to.)
      if (one.name !== "checkingCard") expect(one.english, one.name).not.toMatch(/card|membership|held|charged/i);
    }
  });

  it("the terms, to the letter", () => {
    expect(MORE_TIME_TERMS).toEqual({
      choice: "+{minutes, plural, one {# min} other {# min}} {price}",
      choiceFromMembership: "+{minutes, plural, one {# min} other {# min}} · from your membership",
      choiceByCard: "+{minutes, plural, one {# min} other {# min}} · {price} by card",
      typed: "minutes ({price})",
      typedFromMembership: "minutes (from your membership)",
      typedByCard: "minutes ({price} by card)",
      byCard: "The price is held on your card when you ask, and let go if the host says no.",
      memberCovers:
        "{minutes, plural, one {Up to # more minute is taken from your membership time, and is back if the host says no.} other {Up to # more minutes are taken from your membership time, and are back if the host says no.}} A longer request is paid by card, all of it: the price is held on your membership's card when you ask, and let go if the host says no.",
      memberByCard: "Your membership time does not cover more time on this call, so it is paid by card: the price is held on your membership's card when you ask, and let go if the host says no.",
      asks: "{customer} asks for {minutes, plural, one {# more minute} other {# more minutes}} ({price} more).",
    });
  });

  it("two sentences stand once, in another area, and are read from there", () => {
    // "You can add up to 7 more minutes.": a refusal, and the line under the choices.
    expect(Object.values(MORE_TIME_WORDS)).not.toContain(MORE_TIME_REFUSALS.upTo);
    expect(E.upTo).toBe(MORE_TIME_REFUSALS.upTo);
    // How two sentences follow each other in one line: the card terms' own.
    expect(E.row).toBe(CARD_TERMS_WORDS.row);
  });

  it("a refusal about the number of minutes knows its sentence, and reads in English as before", () => {
    expect(minutesProblem(7.5, 60)?.message).toBe("Enter a whole number of minutes.");
    expect(minutesProblem(5, 4)?.message).toBe("There is no room to add time to this call.");
    expect(minutesProblem(4, 60)?.message).toBe("The least you can add is 5 minutes.");
    expect(minutesProblem(24, 23)?.message).toBe("You can add up to 23 more minutes.");
    expect(minutesProblem(24, 23)?.sentence).toBe(MORE_TIME_REFUSALS.upTo);
    expect(minutesProblem(24, 23)?.values).toEqual({ fits: 23 });
  });

  it("in a made-up translation the words stand in another order, and each blank is still filled", () => {
    // Made-up Japanese: the name stands first, the price before the minutes, and two sentences follow each other without a space.
    const said: MoreTimeSaid = {
      words: translated(MORE_TIME_WORDS, {
        waiting: [MORE_TIME_WORDS.waiting, "{host}の返事を待っています（{minutes, plural, other {あと#分}}）。"],
        endedDeclined: [MORE_TIME_WORDS.endedDeclined, "予約どおりに終わります。{host}は今は延長できません。"],
        otherRange: [MORE_TIME_WORDS.otherRange, "{to}から{from}までの分"],
        added: [MORE_TIME_WORDS.added, "{minutes, plural, other {#分追加}}"],
      }),
      terms: translated(MORE_TIME_TERMS, {
        choice: [MORE_TIME_TERMS.choice, "{price} +{minutes, plural, other {#分}}"],
        choiceByCard: [MORE_TIME_TERMS.choiceByCard, "カードで{price} · +{minutes, plural, other {#分}}"],
        typedByCard: [MORE_TIME_TERMS.typedByCard, "分（カードで{price}）"],
        asks: [MORE_TIME_TERMS.asks, "（{price}追加）{customer}が{minutes, plural, other {あと#分}}を希望"],
        byCard: [MORE_TIME_TERMS.byCard, "聞くときに料金がカードに確保されます。"],
      }),
      upTo: "{fits, plural, other {あと#分まで。}}",
      row: "{before}{next}",
      language: "ja",
    };
    expect(waitingSaid(said, 10, "Maya")).toBe("Mayaの返事を待っています（あと10分）。");
    expect(endedSaid(said, "declined", "Maya")).toBe("予約どおりに終わります。Mayaは今は延長できません。");
    expect(otherRangeSaid(said, 5, 40)).toBe("40から5までの分");
    expect(addedSaid(said, 10)).toBe("10分追加");
    expect(choiceSaid(said, paid, 5)).toBe("$6.67 +5分");
    expect(choiceSaid(said, member, 15)).toBe("カードで$20.00 · +15分");
    expect(typedSaid(said, member, 15)).toBe("分（カードで$20.00）");
    expect(asksSaid(said, "Sam", 10, 1333)).toBe("（$13.33追加）Samがあと10分を希望");
    expect(smallSaid(said, { ...paid, fits: 7 })).toBe("あと7分まで。聞くときに料金がカードに確保されます。");
    // A sentence with no translation stays English inside the same bar, with its English forms of a count.
    expect(choiceSaid(said, member, 5)).toBe("+5 min · from your membership");
    expect(asksSaid(said, "Sam", 1, 0)).toBe("Sam asks for 1 more minute.");
  });
});
