import { describe, expect, it, vi } from "vitest";

// Only how a moment is written is read here: the file that writes it for an account opens the database.
vi.mock("@/db", async () => ({ db: {}, schema: await vi.importActual("@/db/schema") }));

import type { OwedPart } from "@/lib/disputes/said-parts";
import { asMoments, inWords } from "./account-time";

const UNTIL = new Date("2026-12-21T19:20:00.000Z");

describe("a sentence about a host's money, in the app's parts", () => {
  it("on the home screen a moment travels as a moment, with the language of its sentence", () => {
    // The sentence still waits for its translation: English, and so is its moment, whatever language was asked for.
    const waits: OwedPart[] = ["A bank dispute waits for your answer until ", { day: UNTIL, written: "en" }, "."];
    expect(asMoments(waits)).toEqual(["A bank dispute waits for your answer until ", { time: "2026-12-21T19:20:00.000Z", written: "en" }, "."]);
    // A translated sentence in another order.
    const translated: OwedPart[] = ["Bis ", { day: UNTIL, written: "de" }, " wartet ein Streit: ", { bold: "$40.00" }];
    expect(asMoments(translated)).toEqual(["Bis ", { time: "2026-12-21T19:20:00.000Z", written: "de" }, " wartet ein Streit: ", { bold: "$40.00" }]);
  });

  it("on a screen about her money every moment is written out for her account, in the language of its sentence", () => {
    const account = { timeZone: "America/New_York" };
    expect(inWords(account, ["Choose by ", { day: UNTIL, written: "en" }, "."])).toEqual(["Choose by ", "Monday, December 21 at 2:20 PM EST", "."]);
    expect(inWords(account, ["Bis ", { day: UNTIL, written: "de" }, " wählen."]).join("")).toMatch(/^Bis Montag, 21\. Dezember .*14:20.* wählen\.$/);
  });
});
