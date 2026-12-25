import { describe, expect, it } from "vitest";
import { plainDaySaid } from "./day-names";
import { dayOfNoteLine, noteDayLine, noteShown, noteToSave, withDayLine } from "./note-page";

/**
 * The date line of a note (plans/171, part 3, piece 3a; rule 6). It is written INTO the stored note and compared
 * with it later, so it stays the American way in every language; only where a note is shown and cannot be changed
 * is the line written the reader's way.
 */
describe("a stored note's date line, shown in the reader's language", () => {
  const stored = "Likes sourdough.\n\nDec 10, 2026\nKnee is better. Call again on Dec 20, 2026 maybe.\n\nJan 4, 2027\n";

  it("what is stored and compared is the American line, exactly as before: nothing here changes it", () => {
    expect(noteDayLine(new Date(2026, 11, 10, 15, 30))).toBe("Dec 10, 2026");
    expect(noteDayLine(new Date(2027, 0, 4, 0, 5))).toBe("Jan 4, 2027");
    expect(withDayLine("Likes sourdough.", "Dec 10, 2026", 5000)).toBe("Likes sourdough.\n\nDec 10, 2026\n");
    expect(withDayLine(stored, "Dec 10, 2026", 5000)).toBeNull();
    expect(noteToSave("Likes sourdough.\n\nDec 10, 2026\n", "Dec 10, 2026")).toBe("Likes sourdough.");
  });

  it("every line the page can write is read back as its day, for every day of four years", () => {
    for (let at = new Date(2025, 0, 1, 12); at.getFullYear() < 2029; at.setDate(at.getDate() + 1)) {
      const line = noteDayLine(at);
      const day = `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, "0")}-${String(at.getDate()).padStart(2, "0")}`;
      expect(dayOfNoteLine(line), line).toBe(day);
      // And the one writer of plain days writes that day as the same line: the two can never drift apart.
      expect(plainDaySaid(day, "shortYear", "en"), line).toBe(line);
    }
  });

  it("only a whole line that is such a date is read as one", () => {
    for (const line of ["", "Dec 10", "Dec 10, 2026.", " Dec 10, 2026", "dec 10, 2026", "Dez 10, 2026", "Feb 30, 2026", "Jan 04, 2027", "Dec 0, 2026", "Dec 32, 2026", "December 10, 2026", "Call again on Dec 20, 2026 maybe."]) expect(dayOfNoteLine(line), line).toBeNull();
    expect(dayOfNoteLine("Feb 29, 2028")).toBe("2028-02-29");
    expect(dayOfNoteLine("Feb 29, 2027")).toBeNull();
  });

  it("an English reader is shown the stored text itself, to the letter", () => {
    expect(noteShown(stored, "en")).toBe(stored);
    expect(noteShown("", "en")).toBe("");
  });

  it("another reader is shown each date line their own way, and every other line as it was typed", () => {
    const german = noteShown(stored, "de");
    const lines = german.split("\n");
    expect(lines).toHaveLength(stored.split("\n").length);
    expect(lines[2]).toBe(plainDaySaid("2026-12-10", "shortYear", "de"));
    expect(lines[2]).not.toBe("Dec 10, 2026");
    expect(lines[5]).toBe(plainDaySaid("2027-01-04", "shortYear", "de"));
    // A date inside a line she typed is hers: it stays.
    expect([lines[0], lines[1], lines[3], lines[4], lines[6]]).toEqual(["Likes sourdough.", "", "Knee is better. Call again on Dec 20, 2026 maybe.", "", ""]);
    // The device's own way of the language, where it has one.
    expect(noteShown("Jan 4, 2027", "de", "de-AT")).toBe(plainDaySaid("2027-01-04", "shortYear", "de", "de-AT"));
    // A note without a date line is the note.
    expect(noteShown("Has a dog called Miso.", "ja")).toBe("Has a dog called Miso.");
  });
});
