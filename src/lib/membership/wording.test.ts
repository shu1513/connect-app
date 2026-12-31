import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

// A made-up German for the box and three of the six sentences, laid over the real area: no translation file is
// read. Its entries stand in another order than the English ones, and the fifth sentence, which names the host,
// is one of those that still wait.
const made = vi.hoisted(() => ({
  german: {
    box: ["I agree to this, and to my card being kept for the monthly payment and for extra time during a call with {host} that my membership time does not cover. It renews every month until I cancel.", "Ich stimme dem zu, auch dass meine Karte für Anrufe mit {host} gespeichert bleibt."],
    "sentences.2": ["Time you have not used when a month ends expires and is not paid back.", "Nicht genutzte Zeit verfällt am Monatsende."],
    "sentences.0": ["You pay {monthly} a month, starting today. It renews by itself every month until you cancel.", "Ab heute zahlst du {monthly} im Monat, bis du kündigst."],
    "sentences.3": ["You can cancel at any time on \"My account\". The month that has begun is still paid for, and you keep its time until it ends.", "Du kannst jederzeit unter „Mein Konto“ kündigen."],
  } as const,
}));
vi.mock("@/words/areas", async () => {
  const real = await vi.importActual<typeof import("@/words/areas")>("@/words/areas");
  const { translated } = await vi.importActual<typeof import("@/lib/home/translated")>("@/lib/home/translated");
  const german = { "membership-terms": translated(real.AREAS["membership-terms"], made.german) } as Record<string, unknown>;
  return { ...real, words: (language: string, area: string) => (language === "de" && area in german ? german[area] : real.words(language as never, area as never)) };
});

import { MEMBERSHIP_TERMS } from "./terms-words";
import { agreementBox, agreementSentences, MEMBERSHIP_WORDING_VERSION } from "./wording";

const maya = { hostName: "Maya", monthlyCents: 4000 };

describe("what a person agrees to when joining a membership (plans/171, part 4, piece 4b; short since plans/197)", () => {
  it("in English, word for word, with the host's numbers in it", () => {
    expect(agreementSentences(maya)).toEqual([
      "You pay $40.00 a month, starting today. It renews by itself every month until you cancel.",
      "Each month the amount is first held on your card. It is taken when you make your first booking of that month, or after 72 hours at the latest.",
      "Time you have not used when a month ends expires and is not paid back.",
      "You can cancel at any time on \"My account\". The month that has begun is still paid for, and you keep its time until it ends.",
      "You can cancel your first membership with Maya within 14 days of joining, with \"Cancel within 14 days\" on your membership's page or by writing to us. Your membership then ends. You pay only for time you used, at the member price (a call you cancelled late or missed counts as used); the rest is given back. By joining you ask for your membership to start today.",
      "The Payment Terms have the full rules.",
    ]);
    expect(agreementBox("Maya")).toBe("I agree to this, and to my card being kept for the monthly payment and for extra time during a call with Maya that my membership time does not cover. It renews every month until I cancel.");
    // With no language handed in, and with English, it is the same.
    expect(agreementSentences(maya, "en")).toEqual(agreementSentences(maya));
    expect(agreementBox("Maya", "en")).toBe(agreementBox("Maya"));
    expect(MEMBERSHIP_TERMS.sentences).toHaveLength(6);
  });

  it("short, and what a person must have read is still said", () => {
    const all = agreementSentences(maya).join(" ");
    // The six sentences of 24 December 2026 were 271 words; these are 160.
    expect(all.split(" ").length).toBeLessThanOrEqual(160);
    for (const kept of ["renews by itself", "72 hours", "expires and is not paid back", "still paid for", "within 14 days of joining", "by writing to us", "By joining you ask for your membership to start today.", "Payment Terms"]) expect(all).toContain(kept);
  });

  it("the version that is recorded with a joining changed with the sentences, and no translation changes it", () => {
    expect(MEMBERSHIP_WORDING_VERSION).toBe("2026-12-30");
    // What a joining records is the version, never the text: the step that records it asks for no sentence.
    const join = readFileSync("src/lib/membership/join.ts", "utf8");
    expect(join).toContain("cardWordingVersion: MEMBERSHIP_WORDING_VERSION");
    expect(join).not.toMatch(/agreementSentences|agreementBox|terms-words/);
  });

  it("a made-up German, in another order: a translated sentence is said in German, the others in English, whole", () => {
    const german = agreementSentences(maya, "de");
    expect(german[0]).toBe("Ab heute zahlst du $40.00 im Monat, bis du kündigst.");
    expect(german[2]).toBe("Nicht genutzte Zeit verfällt am Monatsende.");
    expect(german[3]).toBe("Du kannst jederzeit unter „Mein Konto“ kündigen.");
    // The ones that still wait for their translation are said in English, whole, with the host's name in them.
    expect(german[1]).toBe(agreementSentences(maya)[1]);
    expect(german[4]).toBe(agreementSentences(maya)[4]);
    expect(german[4]).toContain("your first membership with Maya within 14 days");
    expect(german[5]).toBe("The Payment Terms have the full rules.");
    expect(agreementBox("Maya", "de")).toBe("Ich stimme dem zu, auch dass meine Karte für Anrufe mit Maya gespeichert bleibt.");
  });

  it("a language with no translation of this area reads it in English", () => {
    expect(agreementSentences(maya, "fr")).toEqual(agreementSentences(maya));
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
