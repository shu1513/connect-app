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
