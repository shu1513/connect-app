import { describe, expect, it, vi } from "vitest";

// Only the plain building of an answer is tried here: nothing reads a database. (The tables' own descriptions are
// the real ones: files this one reaches build pieces of questions from them as they are loaded.)
vi.mock("server-only", () => ({}));
vi.mock("@/db", async () => ({ db: {}, schema: await import("@/db/schema") }));
// A made-up partial German: member time's price has its translation, and nothing else of the answer has one.
vi.mock("@/lib/membership/time-said", async () => {
  const { ENGLISH_MEMBER_TIME } = await import("@/lib/membership/time-words");
  const { MEMBER_TIME_WORDS } = await import("@/lib/membership/time-sentences");
  const { translated } = await import("@/lib/home/translated");
  const german = { ...ENGLISH_MEMBER_TIME, words: translated(MEMBER_TIME_WORDS, { partPrice: [MEMBER_TIME_WORDS.partPrice, "{amount} + {minutes, plural, one {# Minute} other {# Minuten}} Mitgliedszeit"] }), language: "de" };
  return { memberTimeSaid: (language: string) => (language === "de" ? german : ENGLISH_MEMBER_TIME) };
});

import { partPrice } from "@/lib/membership/part-words";
import { memberTimeSaid } from "@/lib/membership/time-said";
import { answerFor } from "./requests";
import type { AppPart } from "./types";

const plain = (parts: AppPart[]) => parts.map((part) => (typeof part === "string" ? part : "bold" in part ? part.bold : "<when>")).join("");
// A request for 15 minutes: 10 from the member's month, the rest by card (plans/169).
const request = { source: "customer", lengthMinutes: 15, startsAt: new Date("2026-12-30T18:00:00.000Z"), totalCents: 667, partMonthId: "a-month", memberMinutes: 10 };

describe("the question a host accepts a request with, for a call with member time and the rest by card", () => {
  it("in English as it was", () => {
    expect(plain(answerFor(request, "Sam", null, null).sure)).toBe("Accept a 15-minute call on <when> for 10 min member time + $6.67?");
  });

  it("a German reader whose question still waits for its translation reads it wholly in English, though the price has its German", () => {
    // Drawn alone, the price is the reader's.
    expect(partPrice({ memberMinutes: 10, cardCents: 667 }, memberTimeSaid("de"))).toBe("$6.67 + 10 Minuten Mitgliedszeit");
    // Inside the question she agrees to with a press, it follows the question.
    expect(plain(answerFor(request, "Sam", null, null, false, "de").sure)).toBe("Accept a 15-minute call on <when> for 10 min member time + $6.67?");
    // A request with no member time in it is as it was.
    expect(plain(answerFor({ ...request, partMonthId: null, memberMinutes: null }, "Sam", null, null, false, "de").sure)).toBe("Accept a 15-minute call on <when> for $6.67?");
  });
});
