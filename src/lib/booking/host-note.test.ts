import { describe, expect, it } from "vitest";
import { HOST_NOTE_WORDS, hostNoteOf } from "./host-note";

describe("a host's own words with a no, proposed times or an invitation (plans/155, rules 23 to 26)", () => {
  it("keeps what she typed, trimmed, and nothing for nothing", () => {
    expect(hostNoteOf("  Sorry I missed you.  ")).toBe("Sorry I missed you.");
    expect(hostNoteOf("")).toBeNull();
    expect(hostNoteOf("   \n ")).toBeNull();
    expect(hostNoteOf(null)).toBeNull();
    expect(hostNoteOf(undefined)).toBeNull();
    expect(hostNoteOf(42)).toBeNull();
  });
  it("takes 300 characters and refuses 301, without cutting anything off", () => {
    expect(hostNoteOf("a".repeat(300))).toBe("a".repeat(300));
    expect(hostNoteOf("a".repeat(301))).toBeUndefined();
    expect(hostNoteOf(` ${"a".repeat(300)} `)).toBe("a".repeat(300));
  });
  it("counts a line break as one character, however the form sent it, and keeps one line", () => {
    expect(hostNoteOf(`${"a".repeat(149)}\r\n${"a".repeat(150)}`)).toBe(`${"a".repeat(149)} ${"a".repeat(150)}`);
    expect(hostNoteOf("Sorry.\n\nI was away.")).toBe("Sorry. I was away.");
  });
  it("is shown as hers", () => {
    expect(HOST_NOTE_WORDS.wrote("Hanna", "I was away.")).toBe("Hanna wrote: “I was away.”");
  });
});
