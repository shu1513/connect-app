import { describe, expect, it } from "vitest";
import { DATED_NOTE, dayWords, earliestToday, NOTE_MAX, noteDayLine, noteToSave, tidyNote, withDayLine } from "./note-rules";

describe("a host's note, as it is stored", () => {
  it("keeps line breaks, whichever way they were sent", () => {
    expect(tidyNote("one\r\ntwo\rthree\nfour")).toBe("one\ntwo\nthree\nfour");
  });

  it("turns control and invisible characters into spaces, and drops what is at the ends", () => {
    expect(tidyNote("  a\u0000b\tc​d e  \n")).toBe("a b c d e");
  });

  it("changes nothing in a note that is already tidy: an unchanged note always compares equal", () => {
    const samples = ["Likes sailing.\n\nSecond call: moved to Lisbon. 😀", "  x \r\n y\u0000 ", "a\n \nb", `${"a".repeat(2498)}\n😀\n${"b".repeat(2498)}`];
    for (const sample of samples) {
      const stored = tidyNote(sample);
      expect(tidyNote(stored)).toBe(stored);
      // A browser sends a form's line breaks as CRLF.
      expect(tidyNote(stored.replace(/\n/g, "\r\n"))).toBe(stored);
    }
  });

  it("counts an emoji as two, and the limit is 5,000", () => {
    expect(NOTE_MAX).toBe(5000);
    expect(tidyNote(`${"a".repeat(2498)}\n😀\n${"b".repeat(2498)}`)).toHaveLength(NOTE_MAX);
  });
});

describe("a dated note's day", () => {
  it("is past only once it is over everywhere in the world", () => {
    // 11:59 on 2 December in London: still 1 December on the far side of the date line.
    expect(earliestToday(new Date("2026-12-02T11:59:00Z"))).toBe("2026-12-01");
    // A minute later the last place on earth has left 1 December.
    expect(earliestToday(new Date("2026-12-02T12:00:00Z"))).toBe("2026-12-02");
  });

  it("so nobody's own today is ever refused, wherever she is", () => {
    const today = (now: Date, timeZone: string) => new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
    for (const moment of ["2026-12-02T00:00:00Z", "2026-12-02T09:30:00Z", "2026-12-02T11:59:59Z", "2026-12-02T12:00:00Z", "2026-12-02T23:59:59Z", "2027-01-01T05:00:00Z"]) {
      for (const zone of ["Pacific/Pago_Pago", "Pacific/Honolulu", "America/New_York", "Europe/London", "Asia/Tokyo", "Pacific/Kiritimati"]) {
        expect(today(new Date(moment), zone) >= earliestToday(new Date(moment))).toBe(true);
      }
    }
  });

  it("is written the same everywhere, and never slips to a neighbouring day", () => {
    expect(dayWords("2026-12-12")).toBe("Sat, Dec 12, 2026");
    expect(dayWords("2027-01-01")).toBe("Fri, Jan 1, 2027");
  });

  it("a note is short, and a host keeps at most 50 that are not yet past", () => {
    expect(DATED_NOTE).toEqual({ max: 300, most: 50 });
  });
});

describe("the date line of the page after a call (plans/139, rule 7)", () => {
  const day = "Dec 10, 2026";

  it("says a call's day the American way", () => {
    expect(noteDayLine(new Date(2026, 11, 10, 15, 30))).toBe(day);
  });

  it("is written at the end, with an empty line before it and a new line to type on", () => {
    expect(withDayLine("", day, NOTE_MAX)).toBe(`${day}\n`);
    expect(withDayLine("Prefers mornings.\n\n", day, NOTE_MAX)).toBe(`Prefers mornings.\n\n${day}\n`);
  });

  it("is not written when a line of the note is that date already", () => {
    expect(withDayLine(`Prefers mornings.\n\n${day}\nAsked about pricing.`, day, NOTE_MAX)).toBeNull();
    expect(withDayLine(`${day}  `, day, NOTE_MAX)).toBeNull();
    // The date inside a sentence is not a date line.
    expect(withDayLine(`We met on ${day}.`, day, NOTE_MAX)).not.toBeNull();
  });

  it("is not written when it would leave no room to type", () => {
    const full = "x".repeat(NOTE_MAX - 5);
    expect(withDayLine(full, day, NOTE_MAX)).toBeNull();
    expect(withDayLine("x".repeat(NOTE_MAX - day.length - 4), day, NOTE_MAX)).toHaveLength(NOTE_MAX - 1);
  });

  it("the same date typed by hand as the last line, under the page's own line, is hers and is saved", () => {
    expect(noteToSave("Dec 10, 2026\nAsked about pricing.\nDec 10, 2026", "Dec 10, 2026")).toBe("Dec 10, 2026\nAsked about pricing.\nDec 10, 2026");
    expect(noteToSave("Old.\n\nDec 10, 2026\n", "Dec 10, 2026")).toBe("Old.");
  });

  it("is never saved bare, also after she typed under it and deleted that again", () => {
    expect(noteToSave(`${day}\n`, day)).toBe("");
    expect(noteToSave(`Prefers mornings.\n\n${day}\n  \n`, day)).toBe("Prefers mornings.");
    expect(noteToSave(`Changed first line.\n\n${day}\n`, day)).toBe("Changed first line.");
  });

  it("is saved with what stands under it", () => {
    expect(noteToSave(`Prefers mornings.\n\n${day}\nAsked about pricing.\n`, day)).toBe(`Prefers mornings.\n\n${day}\nAsked about pricing.`);
  });

  it("a page that wrote no date line saves the note as it is, also when it ends in a date", () => {
    expect(noteToSave(`Prefers mornings.\n${day}\n`, null)).toBe(`Prefers mornings.\n${day}`);
  });
});
