import { describe, expect, it } from "vitest";
import { say } from "./say";
import { sentenceParts } from "./sentence-parts";

describe("a sentence in parts", () => {
  const sentence = "<b>You are not charged now.</b> The price of {price} is held on your card until <start></start>.";

  it("cuts a whole sentence into plain words, stressed words and moments", () => {
    expect(sentenceParts(say(sentence, { price: "$50.00" }, "en"), { start: "2027-01-06T19:00:00.000Z" })).toEqual([
      { bold: "You are not charged now." },
      " The price of $50.00 is held on your card until ",
      { time: "2027-01-06T19:00:00.000Z" },
      ".",
    ]);
  });

  it("a translation may put the stressed words and the moment anywhere", () => {
    expect(sentenceParts("Bis <start></start> wird der Preis nur vorgemerkt. <b>Jetzt wird nichts abgebucht.</b>", { start: "T" })).toEqual([
      "Bis ",
      { time: "T" },
      " wird der Preis nur vorgemerkt. ",
      { bold: "Jetzt wird nichts abgebucht." },
    ]);
  });

  it("a mark nobody knows is its plain words, and a sentence without marks is one part", () => {
    expect(sentenceParts("See <more>the rules</more>.")).toEqual(["See ", "the rules", "."]);
    expect(sentenceParts("Plain words.")).toEqual(["Plain words."]);
    expect(sentenceParts("")).toEqual([]);
  });
});
