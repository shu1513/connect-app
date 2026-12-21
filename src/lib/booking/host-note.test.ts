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
  it("is shown as hers", () => {
    expect(HOST_NOTE_WORDS.wrote("Hanna", "I was away.")).toBe("Hanna wrote: “I was away.”");
  });
});
