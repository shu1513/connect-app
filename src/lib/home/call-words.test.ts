import { describe, expect, it } from "vitest";
import { CALL_WORDS } from "./call-words";
import { HOME_CALENDAR_WORDS } from "./home-calendar-words";
import { aroundWhen, HOME_WORDS } from "./home-words";
import { blanksOf } from "./say";
import { sentenceParts } from "./sentence-parts";
import { sentencesOf, translated } from "./translated";

describe("the words of a call's page and of the lists of calls (plans/171, piece 2k)", () => {
  it("is sentences only, and none of them is empty", () => {
    const all = sentencesOf(CALL_WORDS);
    expect(all).toHaveLength(Object.keys(CALL_WORDS).length);
    for (const one of all) expect(one.english.trim(), one.name).not.toBe("");
  });

  it("an amount of money is always a blank, never written into a sentence", () => {
    for (const one of sentencesOf(CALL_WORDS)) expect(one.english, one.name).not.toMatch(/\$\d/);
  });

  it("the row's own words stand once, with the calendar", () => {
    for (const twice of ["Open now", "Finished", "Details: {name}", "Details of my call with {name}", "Open my call with {name}", "See the details"]) {
      expect(Object.values(CALL_WORDS), twice).not.toContain(twice);
      expect(Object.values(HOME_CALENDAR_WORDS), twice).toContain(twice);
    }
  });

  it("a moment stands where the language puts it: the phone apps write it between what comes before and after", () => {
    expect(aroundWhen(CALL_WORDS.opens)).toEqual({ before: "Opens ", after: "" });
    const japanese = translated(CALL_WORDS, { opens: [CALL_WORDS.opens, "<when></when> に開きます"], span: [CALL_WORDS.span, "{end} まで、<b>{start}</b> から"] });
    expect(aroundWhen(japanese.opens)).toEqual({ before: "", after: " に開きます" });
    expect(sentenceParts(CALL_WORDS.span, { start: "5:00 PM", end: "5:30 PM" }, {}, "en")).toEqual([{ bold: "5:00 PM" }, " to 5:30 PM"]);
    expect(sentenceParts(japanese.span, { start: "5:00 PM", end: "5:30 PM" }, {}, "ja")).toEqual(["5:30 PM まで、", { bold: "5:00 PM" }, " から"]);
    expect(sentenceParts(CALL_WORDS.tooEarly, {}, { when: "2026-12-30T18:00:00.000Z" }, "en")).toEqual(["You can confirm your card for this call from ", { time: "2026-12-30T18:00:00.000Z" }, "."]);
    expect(sentenceParts(CALL_WORDS.when, { how: "up to $40.00" }, { when: "2026-12-30T18:00:00.000Z" }, "en")).toEqual([{ time: "2026-12-30T18:00:00.000Z" }, " · up to $40.00"]);
    expect(sentenceParts(CALL_WORDS.callNowWhen, { how: "up to $40.00" }, { when: "2026-12-30T18:00:00.000Z" }, "en")).toEqual(["Call now: ", { time: "2026-12-30T18:00:00.000Z" }, " · up to $40.00"]);
  });

  it("the sentences the website and the apps say in two forms differ only in their last words", () => {
    expect(blanksOf(CALL_WORDS.opensIn)).toEqual(blanksOf(CALL_WORDS.opensInApp));
    expect(CALL_WORDS.opensIn).toBe(`${CALL_WORDS.opensInApp}.`);
    expect(CALL_WORDS.payNotConfirmedWeb.replace("reload the page", "try again")).toBe(CALL_WORDS.payNotConfirmedApp);
    expect(CALL_WORDS.owedNotConfirmedWeb.replace("reload the page", "try again")).toBe(CALL_WORDS.owedNotConfirmedApp);
  });
});
