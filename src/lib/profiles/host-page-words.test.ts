import { describe, expect, it } from "vitest";
import { HOST_WORDS } from "@/lib/home/host-words";
import { LENGTH_WORDS } from "@/lib/home/length-words";
import { say } from "@/lib/home/say";
import { translated } from "@/lib/home/translated";
import { BLOCK_WORDS } from "@/lib/safety/block-words";
import { REPORT_WORDS } from "@/lib/safety/report-words";
import { ASK_WORDS, lengthChoice, lengthChoiceIn, lengthPrice, priceWords } from "./host-page-words";

// Made-up translations, only to show that each language orders a sentence its own way. No translation file is read.
const GERMAN = {
  page: translated(HOST_WORDS, { lengthChoice: [HOST_WORDS.lengthChoice, "{price} für {length}"] }),
  lengths: translated(LENGTH_WORDS, { minutes: [LENGTH_WORDS.minutes, "{minutes, plural, one {# Minute} other {# Minuten}}"] }),
};

describe("a length with its price on a host's page (plans/171, piece 2e)", () => {
  it("reads in English as it always did, also for a screen that has not been moved yet", () => {
    // $20.00 per 15 minutes.
    expect(lengthChoice(30, 2000)).toBe("30 minutes, $40.00");
    expect(lengthChoice(15, 2000)).toBe("15 minutes, $20.00");
    expect(lengthChoiceIn({ page: HOST_WORDS, lengths: LENGTH_WORDS }, 30, 2000, "en")).toBe(lengthChoice(30, 2000));
  });

  it("another language puts the price where it belongs, and money stays as it is", () => {
    expect(lengthChoiceIn(GERMAN, 30, 2000, "de")).toBe("$40.00 für 30 Minuten");
    expect(lengthPrice(30, 2000)).toBe("$40.00");
  });

  it("\"no open times\" on a screen that has not been moved yet is her page's own sentence", () => {
    expect(ASK_WORDS.noTimes).toBe("There are no open times for this length right now. Please look again later.");
    expect(ASK_WORDS.noTimes).toBe(HOST_WORDS.noTimes);
  });

  it("the two links at the foot of her page say what the report form and the block button say elsewhere", () => {
    // Elsewhere they are English until part 4 of the plan moves them: until then the two must not drift apart.
    expect(HOST_WORDS.report).toBe(REPORT_WORDS.reportPage);
    expect(say(HOST_WORDS.block, { name: "Maya Makes" }, "en")).toBe(BLOCK_WORDS.label("Maya Makes"));
  });
  it("a price in another money says whose it is, and a US dollar price reads as it always did (plans/182, part 5)", () => {
    expect(lengthPrice(30, 5000, "aud")).toBe("A$100.00");
    expect(lengthChoice(30, 5000, "aud")).toBe(lengthChoice(30, 5000).replace("$100.00", "A$100.00"));
    expect(lengthChoiceIn(GERMAN, 30, 5000, "de", "aud")).toContain("A$100.00");
    expect(priceWords(5000, "aud")).toBe("A$50.00 per 15 minutes");
    expect(priceWords(5000, "usd")).toBe(priceWords(5000));
    expect(lengthPrice(30, 5000, "usd")).toBe("$100.00");
  });
});
