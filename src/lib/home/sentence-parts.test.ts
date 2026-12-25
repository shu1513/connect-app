import { describe, expect, it } from "vitest";
import { sentenceParts } from "./sentence-parts";

describe("a sentence in parts", () => {
  const sentence = "<b>You are not charged now.</b> The price of {price} is held on your card until <start></start>.";

  it("cuts a whole sentence into plain words, stressed words and moments", () => {
    expect(sentenceParts(sentence, { price: "$50.00" }, { start: "2027-01-06T19:00:00.000Z" }, "en")).toEqual([
      { bold: "You are not charged now." },
      " The price of $50.00 is held on your card until ",
      { time: "2027-01-06T19:00:00.000Z" },
      ".",
    ]);
  });

  it("a translation may put the stressed words and the moment anywhere", () => {
    expect(sentenceParts("Bis <start></start> wird der Preis nur vorgemerkt. <b>Jetzt wird nichts abgebucht.</b>", {}, { start: "T" }, "de")).toEqual([
      "Bis ",
      { time: "T" },
      " wird der Preis nur vorgemerkt. ",
      { bold: "Jetzt wird nichts abgebucht." },
    ]);
  });

  it("a person's name that holds a mark stays the letters it is", () => {
    expect(sentenceParts("Meet {host} at <start></start>.", { host: "Sam <start></start> <b>Jones</b>" }, { start: "T" }, "en")).toEqual(["Meet Sam <start></start> <b>Jones</b> at ", { time: "T" }, "."]);
    expect(sentenceParts("<b>{host}</b> said yes.", { host: "Sam <more>x</more>" }, {}, "en")).toEqual([{ bold: "Sam <more>x</more>" }, " said yes."]);
  });

  it("a counted thing inside one part is counted", () => {
    expect(sentenceParts("<b>{n, plural, one {# minute} other {# minutes}}</b> left.", { n: 1 }, {}, "en")).toEqual([{ bold: "1 minute" }, " left."]);
  });

  it("a mark nobody knows is its plain words, and a sentence without marks is one part", () => {
    expect(sentenceParts("See <more>the rules</more>.", {}, {}, "en")).toEqual(["See ", "the rules", "."]);
    expect(sentenceParts("Plain words.", {}, {}, "en")).toEqual(["Plain words."]);
    expect(sentenceParts("", {}, {}, "en")).toEqual([]);
  });
});

describe("a sentence in parts on a screen written from the right (plans/171, part 6, rules 5 and 6)", () => {
  it("keeps a price together that stands alone in its part of an Arabic sentence", () => {
    expect(sentenceParts("هذا الأسبوع: <b>{amount}</b>", { amount: "$50.00" }, {}, "ar")).toEqual(["هذا الأسبوع: ", { bold: "\u2068$50.00\u2069" }]);
    // An English sentence fills its blanks bare, as before.
    expect(sentenceParts("This week: <b>{amount}</b>", { amount: "$50.00" }, {}, "ar")).toEqual(["This week: ", { bold: "$50.00" }]);
  });

  it("leaves no unseen sign as a part of its own where a waiting sentence begins or ends with a mark", () => {
    expect(sentenceParts("\u2066<b>{people} people</b> are waiting for a time.\u2069", { people: 4 }, {}, "ar")).toEqual([{ bold: "\u20664 people" }, " are waiting for a time.\u2069"]);
    expect(sentenceParts("\u2066You can enter in <b>{when}</b>\u2069", { when: "5 minutes" }, {}, "ar")).toEqual(["\u2066You can enter in ", { bold: "5 minutes\u2069" }]);
    // Beside a moment the sign stays as it is: the device writes that part.
    expect(sentenceParts("\u2066<when></when> is kept for you.\u2069", {}, { when: "2027-01-06T19:00:00.000Z" }, "ar")).toEqual(["\u2066", { time: "2027-01-06T19:00:00.000Z" }, " is kept for you.\u2069"]);
  });
});
