import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

// A made-up German for the box and three of the six sentences, laid over the real area: no translation file is
// read. Its entries stand in another order than the English ones, and the third sentence names the host before the
// time, the other way round from the English.
const made = vi.hoisted(() => ({
  german: {
    box: ["I agree to this, and to my card being kept for the monthly payment and for extra time during a call with {host} that my membership time does not cover. It renews every month until I cancel.", "Ich stimme dem zu, auch dass meine Karte für Anrufe mit {host} gespeichert bleibt."],
    "sentences.2": ["Each month gives you {time} of calls with {host}. Time you have not used when a month ends expires and is not paid back.", "Mit {host} hast du jeden Monat {time}. Nicht genutzte Zeit verfällt."],
    "sentences.0": ["You pay {monthly} a month, starting today. It renews by itself every month until you cancel.", "Ab heute zahlst du {monthly} im Monat, bis du kündigst."],
    "sentences.3": ["You can cancel at any time on \"My account\"; your membership then runs to the end of the month you paid for.", "Du kannst jederzeit unter „Mein Konto“ kündigen."],
  } as const,
  lengths: {
    hours: ["{hours, plural, one {# hour} other {# hours}}", "{hours, plural, one {# Stunde} other {# Stunden}}"],
    minutes: ["{minutes, plural, one {# minute} other {# minutes}}", "{minutes, plural, one {# Minute} other {# Minuten}}"],
  } as const,
}));
vi.mock("@/words/areas", async () => {
  const real = await vi.importActual<typeof import("@/words/areas")>("@/words/areas");
  const { translated } = await vi.importActual<typeof import("@/lib/home/translated")>("@/lib/home/translated");
  const german = { "membership-terms": translated(real.AREAS["membership-terms"], made.german), lengths: translated(real.AREAS.lengths, made.lengths) } as Record<string, unknown>;
  return { ...real, words: (language: string, area: string) => (language === "de" && area in german ? german[area] : real.words(language as never, area as never)) };
});

import { MEMBERSHIP_TERMS } from "./terms-words";
import { agreementBox, agreementSentences, MEMBERSHIP_WORDING_VERSION } from "./wording";

const maya = { hostName: "Maya", monthlyCents: 4000, includedMinutes: 120 };

describe("what a person agrees to when joining a membership (plans/171, part 4, piece 4b)", () => {
  it("in English, word for word, with the host's numbers in it", () => {
    expect(agreementSentences(maya)).toEqual([
      "You pay $40.00 a month, starting today. It renews by itself every month until you cancel.",
      "If Maya lowers the member price, you pay less from your next month; your time stays the same.",
      "Each month gives you 2 hours of calls with Maya. Time you have not used when a month ends expires and is not paid back.",
      "You can cancel at any time on \"My account\"; your membership then runs to the end of the month you paid for.",
      "At the start of each month the amount is first only held on your card. It is taken when you make your first booking of that month, or after 72 hours, whichever comes first (sooner if your card's hold ends sooner; \"My account\" shows the exact time). Until it is taken you can choose \"Cancel now\": then nothing is charged for that month and your membership is paused that day. (Cancelling the normal way does not let the hold go: the month is yours, and its amount is taken.)",
      "You can cancel your first membership with Maya within 14 days of joining: with \"Cancel within 14 days\" on your membership's page, or by writing to us (a request in writing counts from the day it reaches us, and your membership ends when we have dealt with it). Your membership then ends at once. Time you used before it ends, and a call you cancelled late or missed if it was charged under your booking's terms, is paid for at the member price; the rest of what you paid is given back. By joining you ask for your membership to start today.",
    ]);
    expect(agreementBox("Maya")).toBe("I agree to this, and to my card being kept for the monthly payment and for extra time during a call with Maya that my membership time does not cover. It renews every month until I cancel.");
    // The time a month gives, as it always read.
    expect(agreementSentences({ ...maya, includedMinutes: 30 })[2]).toContain("gives you 30 minutes of calls with Maya");
    expect(agreementSentences({ ...maya, includedMinutes: 90 })[2]).toContain("gives you 1 hour 30 minutes of calls with Maya");
    expect(agreementSentences({ ...maya, includedMinutes: 60 })[2]).toContain("gives you 1 hour of calls with Maya");
    // With no language handed in, and with English, it is the same.
    expect(agreementSentences(maya, "en")).toEqual(agreementSentences(maya));
    expect(agreementBox("Maya", "en")).toBe(agreementBox("Maya"));
    expect(MEMBERSHIP_TERMS.sentences).toHaveLength(6);
  });

  it("the version that is recorded with a joining is the same as before, and no translation changes it", () => {
    expect(MEMBERSHIP_WORDING_VERSION).toBe("2026-12-24");
    // What a joining records is the version, never the text: the step that records it asks for no sentence.
    const join = readFileSync("src/lib/membership/join.ts", "utf8");
    expect(join).toContain("cardWordingVersion: MEMBERSHIP_WORDING_VERSION");
    expect(join).not.toMatch(/agreementSentences|agreementBox|terms-words/);
  });

  it("a made-up German, in another order: a translated sentence is said in German, with the time in German too", () => {
    const german = agreementSentences({ ...maya, includedMinutes: 150 }, "de");
    expect(german[0]).toBe("Ab heute zahlst du $40.00 im Monat, bis du kündigst.");
    expect(german[2]).toBe("Mit Maya hast du jeden Monat 2 Stunden 30 Minuten. Nicht genutzte Zeit verfällt.");
    expect(german[3]).toBe("Du kannst jederzeit unter „Mein Konto“ kündigen.");
    // The ones that still wait for their translation are said in English, whole.
    expect(german[1]).toBe("If Maya lowers the member price, you pay less from your next month; your time stays the same.");
    expect(german[4]).toBe(agreementSentences(maya)[4]);
    expect(german[5]).toBe(agreementSentences(maya)[5]);
    expect(agreementBox("Maya", "de")).toBe("Ich stimme dem zu, auch dass meine Karte für Anrufe mit Maya gespeichert bleibt.");
  });

  it("a sentence that still waits for its translation keeps its time in English: never half one language", () => {
    // French has no translation of this area: the third sentence is English, and so is the time in it.
    expect(agreementSentences(maya, "fr")[2]).toBe("Each month gives you 2 hours of calls with Maya. Time you have not used when a month ends expires and is not paid back.");
  });
});

describe("what is agreed to, in the money of the host's offer (plans/182-a-hosts-own-currency.md, part 7)", () => {
  it("an offer in Australian dollars says \"A$40.00\"; US dollars, said or not said, read as before", () => {
    expect(agreementSentences({ ...maya, currency: "aud" }, "en")[0]).toBe("You pay A$40.00 a month, starting today. It renews by itself every month until you cancel.");
    expect(agreementSentences({ ...maya, currency: "usd" }, "en")).toEqual(agreementSentences(maya, "en"));
    expect(agreementSentences(maya, "en")[0]).toBe("You pay $40.00 a month, starting today. It renews by itself every month until you cancel.");
    // Only the amount differs.
    expect(agreementSentences({ ...maya, currency: "aud" }, "en").slice(1)).toEqual(agreementSentences(maya, "en").slice(1));
  });
});
