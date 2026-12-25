import { describe, expect, it } from "vitest";
import { CALL_WORDS, callRowSaid } from "./call-words";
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

  it("a call's row on the website, as the server says it", () => {
    expect(callRowSaid(CALL_WORDS, HOME_WORDS, { minutes: 30, noLength: null, name: "Emma", finished: false }, "en")).toEqual({ length: "30 minutes", hosting: "I host this call", openNow: "Open now", finished: "Finished", label: "Open: Emma" });
    expect(callRowSaid(CALL_WORDS, HOME_WORDS, { minutes: 75, noLength: null, name: "Emma", finished: true }, "en")).toMatchObject({ length: "75 minutes", label: "Details: Emma" });
    // A call now that is still running has no length: the words that stand in its place are said as they came.
    expect(callRowSaid(CALL_WORDS, HOME_WORDS, { minutes: 15, noLength: "No fixed length", name: "Emma", finished: false }, "en").length).toBe("No fixed length");
  });

  it("the row in a language that puts the name first and counts its minutes another way", () => {
    const german = translated(CALL_WORDS, { detailsNamed: [CALL_WORDS.detailsNamed, "{name}: Einzelheiten"], finished: [CALL_WORDS.finished, "Beendet"] });
    const home = translated(HOME_WORDS, { minutes: [HOME_WORDS.minutes, "{minutes, plural, one {# Minute} other {# Minuten}}"], openNamed: [HOME_WORDS.openNamed, "{name} öffnen"] });
    expect(callRowSaid(german, home, { minutes: 1, noLength: null, name: "Emma", finished: true }, "de")).toEqual({ length: "1 Minute", hosting: "I host this call", openNow: "Open now", finished: "Beendet", label: "Emma: Einzelheiten" });
    expect(callRowSaid(german, home, { minutes: 30, noLength: null, name: "Emma", finished: false }, "de")).toMatchObject({ length: "30 Minuten", label: "Emma öffnen" });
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
