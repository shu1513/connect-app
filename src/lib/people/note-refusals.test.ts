import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

// Only the refusals are tried here: everything that asks the database is covered by the check scripts.
vi.mock("@/db", async () => ({ db: {}, schema: await import("@/db/schema") }));
vi.mock("server-only", () => ({}));

import { isRefusal, Refusal } from "@/lib/home/refusal";
import { AREAS } from "@/words/areas";
import { refusalAreas, refusalSaid } from "@/words/said";
import { NoteChangedError, NoteError } from "./contacts";
import { NOTE_REFUSALS } from "./note-refusals";
import { NOTE_MAX } from "./note-rules";

/** A file's source as its sentences read: line breaks and indentation gone. */
const read = (path: string) => readFileSync(path, "utf8").replace(/\s+/g, " ");

const NO = NOTE_REFUSALS;

describe("what saving a note is refused with, in English, word for word (plans/171, part 3, piece 3t)", () => {
  it("the sentences that were written inside the library, to the letter", () => {
    expect(new NoteError(NO.tooLong, { max: NOTE_MAX }).message).toBe("A note can be up to 5,000 characters.");
    expect(new NoteError(NO.tooLong, { max: 1 }).message).toBe("A note can be up to 1 character.");
    expect(new NoteError(NO.notYourCall).message).toBe("You can keep a note only for a call you hosted, once it has ended.");
    expect(new NoteError(NO.notYourCustomer).message).toBe("You can keep a note only about someone who has asked you for a call.");
    expect(new NoteChangedError().message).toBe("This note was changed somewhere else. Copy what you typed, then reload the page to see the newer note.");
  });

  it("each knows its sentence, so whoever catches it can tell one from another and say it to its reader", () => {
    const tooLong = new NoteError(NO.tooLong, { max: NOTE_MAX });
    expect(tooLong).toBeInstanceOf(Refusal);
    expect([isRefusal(tooLong, NO.tooLong), isRefusal(tooLong, NO.notYourCall), isRefusal(new NoteChangedError(), NO.changed)]).toEqual([true, false, true]);
    expect(new NoteChangedError()).toBeInstanceOf(NoteError);
    // English is said as it was thrown; a language whose round of translating has not come yet reads the same English, counted the English way.
    for (const language of ["en", "de", "fr"] as const) {
      expect(refusalSaid(tooLong, language).replace(/[‹›]/g, "")).toBe("A note can be up to 5,000 characters.");
      expect(refusalSaid(new NoteError(NO.notYourCustomer), language).replace(/[‹›]/g, "")).toBe(NO.notYourCustomer);
    }
  });

  it("the area is listed among the refusals, holds sentences only, and no file writes these sentences itself", () => {
    expect(AREAS["notes-refusals"]).toBe(NOTE_REFUSALS);
    expect(refusalAreas()).toContain("notes-refusals");
    expect(Object.values(NOTE_REFUSALS).every((sentence) => typeof sentence === "string")).toBe(true);
    for (const path of ["src/lib/people/contacts.ts", "src/lib/people/call-notes.ts"]) {
      const source = read(path);
      for (const gone of ['NoteError("', "NoteError(`", "You can keep a note only", "A note can be up to"]) expect(source, `${path}: ${gone}`).not.toContain(gone);
    }
    // The steps that save say a refusal in the reader's language.
    expect(read("src/app/contacts/actions.ts")).toContain("refusalSaid(error, language)");
    for (const path of ["src/app/api/app/contacts/[key]/[step]/route.ts", "src/app/api/app/calls/[id]/[step]/route.ts"]) expect(read(path), path).toContain("refusalSaid(error, asked.language)");
  });
});
