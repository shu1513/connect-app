import { describe, expect, it } from "vitest";
import { APP_PIECES_WORDS } from "./app-pieces-words";
import { APP_WORDS } from "./app-words";
import { CALL_WORDS } from "./call-words";
import { HOME_CALENDAR_WORDS } from "./home-calendar-words";
import { HOURS_GRID_WORDS } from "./hours-grid-words";
import { HOURS_WORDS } from "./hours-words";
import { OPEN_TIMES_WORDS, zoneLineSaid } from "./open-times-words";
import { say } from "./say";
import { sentencesOf, translated } from "./translated";

/**
 * What the small shared pieces of the phone apps say by themselves (plans/171, part 4, piece 4a): the area's
 * English is what those pieces said before, to the letter.
 */
describe('the area "app-pieces"', () => {
  it("English is what the pieces said before, to the letter", () => {
    expect(APP_PIECES_WORDS).toEqual({
      notChosen: "{label}: not chosen yet",
      change: "Change: {label}",
      choose: "Choose: {label}",
      ok: "OK",
      photoOf: "Photo of {name}",
      moreDays: "Show more days",
    });
    // The field that chooses a time, as it was put together before: its line, and its button.
    const before = (label: string, shown: string) => ({ line: `${label}: ${shown || "not chosen yet"}`, button: `${shown ? "Change" : "Choose"}: ${label}` });
    expect({ line: say(HOURS_WORDS.app.chosen, { label: "From", value: "6:00 PM" }, "en"), button: say(APP_PIECES_WORDS.change, { label: "From" }, "en") }).toEqual(before("From", "6:00 PM"));
    expect({ line: say(APP_PIECES_WORDS.notChosen, { label: "From" }, "en"), button: say(APP_PIECES_WORDS.choose, { label: "From" }, "en") }).toEqual(before("From", ""));
    expect(say(APP_PIECES_WORDS.photoOf, { name: "Ada Lovelace" }, "en")).toBe("Photo of Ada Lovelace");
  });

  it("what the same pieces read from other areas is the English they said before", () => {
    expect([HOURS_GRID_WORDS.done, HOME_CALENDAR_WORDS.close, CALL_WORDS.notFoundTitle, APP_WORDS.back]).toEqual(["Done", "Close", "Not found", "Back"]);
    expect(say(APP_WORDS.unreachable, { app: "Creator Blvd" }, "en")).toBe("Cannot reach Creator Blvd. Check your connection and try again.");
    expect(APP_WORDS.notKnown).toBe("We could not tell whether that was saved. Look at what the screen shows now.");
    // The line over the short list of times, as it was put together before: with and without what a star means.
    const before = (zone: string, mark: string | null) => `Time zone: ${zone}${mark ? `. ★ ${mark}` : ""}`;
    expect(zoneLineSaid(OPEN_TIMES_WORDS, "Pacific Time (Los Angeles)", null, "en")).toBe(before("Pacific Time (Los Angeles)", null));
    expect(zoneLineSaid(OPEN_TIMES_WORDS, "Pacific Time (Los Angeles)", "A time for members only", "en")).toBe(before("Pacific Time (Los Angeles)", "A time for members only"));
  });

  it("a translation may put the label where its language wants it", () => {
    // A made-up German, only to show that the blank goes where another language puts it. No translation file is read.
    const german = translated(APP_PIECES_WORDS, {
      notChosen: [APP_PIECES_WORDS.notChosen, "Noch nicht gewählt ({label})"],
      change: [APP_PIECES_WORDS.change, "{label} ändern"],
      photoOf: [APP_PIECES_WORDS.photoOf, "{name}: Foto"],
    });
    expect(say(german.notChosen, { label: "Von" }, "de")).toBe("Noch nicht gewählt (Von)");
    expect(say(german.change, { label: "Von" }, "de")).toBe("Von ändern");
    expect(say(german.photoOf, { name: "Ada Lovelace" }, "de")).toBe("Ada Lovelace: Foto");
    // A sentence nobody has translated is said in English, whole.
    expect(german.choose).toBe("Choose: {label}");
    expect(german.moreDays).toBe("Show more days");
  });

  it("sentences only, and each stands once: none of them is in an area the pieces read beside it", () => {
    const here = sentencesOf(APP_PIECES_WORDS).map((one) => one.english);
    expect(here).toHaveLength(6);
    expect(new Set(here).size).toBe(here.length);
    for (const other of [APP_WORDS, CALL_WORDS, HOME_CALENDAR_WORDS, HOURS_GRID_WORDS, HOURS_WORDS, OPEN_TIMES_WORDS]) {
      const theirs = sentencesOf(other).map((one) => one.english);
      for (const sentence of here) expect(theirs, sentence).not.toContain(sentence);
    }
  });
});
