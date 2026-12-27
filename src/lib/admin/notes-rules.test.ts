import { describe, expect, it } from "vitest";
import { isNoteNumber, NOTE_MAX, noteText } from "./notes-rules";
import { signInWords } from "./words";

describe("a note by staff", () => {
  it("is kept without the space around it, with its line breaks", () => {
    expect(noteText("  Sam called twice.\nHe waits for the refund.  \n")).toEqual({ text: "Sam called twice.\nHe waits for the refund." });
  });

  it("keeps a line break as one character, however the form sent it", () => {
    expect(noteText("one\r\ntwo\rthree\nfour")).toEqual({ text: "one\ntwo\nthree\nfour" });
    expect(noteText(`${"a".repeat(NOTE_MAX - 2)}\r\nb`)).toEqual({ text: `${"a".repeat(NOTE_MAX - 2)}\nb` });
  });

  it("leaves out the character the database refuses", () => {
    expect(noteText("one\u0000two")).toEqual({ text: "onetwo" });
    expect(noteText("\u0000")).toEqual({ problem: "Write the note first. Nothing was added." });
  });

  it("is refused when nothing is written", () => {
    expect(noteText("")).toEqual({ problem: "Write the note first. Nothing was added." });
    expect(noteText("  \n ")).toEqual({ problem: "Write the note first. Nothing was added." });
  });

  it("is refused when it is longer than the limit, and kept at the limit", () => {
    expect(noteText("a".repeat(NOTE_MAX))).toEqual({ text: "a".repeat(NOTE_MAX) });
    expect(noteText("a".repeat(NOTE_MAX + 1))).toEqual({ problem: "A note can be up to 2,000 characters long. Nothing was added." });
  });

  it("has a number written the usual way only", () => {
    expect(isNoteNumber("3f2b8c1a-9d4e-4f6a-8b7c-1a2b3c4d5e6f")).toBe(true);
    expect(isNoteNumber("3F2B8C1A-9D4E-4F6A-8B7C-1A2B3C4D5E6F")).toBe(false);
    expect(isNoteNumber("{3f2b8c1a-9d4e-4f6a-8b7c-1a2b3c4d5e6f}")).toBe(false);
    expect(isNoteNumber("")).toBe(false);
  });
});

describe("how a person signs in, in words", () => {
  it("names each way once, a password first", () => {
    expect(signInWords(["google", "credential"])).toBe("a password and Google");
    expect(signInWords(["credential"])).toBe("a password");
    expect(signInWords(["facebook", "google", "credential", "google"])).toBe("a password, Google and Facebook");
  });

  it("says so when there is none, and keeps a name it does not know", () => {
    expect(signInWords([])).toBe("nothing yet");
    expect(signInWords(["apple"])).toBe("apple");
  });
});
