import { describe, expect, it, vi } from "vitest";

// Only what is said is tried here: nothing reads a database. (The four refusals of a note's day and text are thrown
// before the database is asked; the fifth is made by hand.)
vi.mock("server-only", () => ({}));
vi.mock("@/db", async () => ({ db: {}, schema: await vi.importActual("@/db/schema") }));
vi.mock("@/lib/safety/switches", () => ({ switches: vi.fn() }));
vi.mock("@/lib/session", () => ({ signedInFrom: vi.fn() }));

import { datedNotesPart, removeDatedNoteFor, writeDatedNoteFor } from "@/lib/app-door/dated-notes";
import { isRefusal } from "@/lib/home/refusal";
import { saidAgain } from "@/lib/home/said-again";
import { SIGN_IN_WORDS } from "@/lib/home/sign-in-words";
import { say } from "@/lib/home/say";
import { sentencesOf, translated } from "@/lib/home/translated";
import { AREAS } from "@/words/areas";
import { refusalSaid } from "@/words/said";
import { NoteError } from "./contacts";
import { DATED_NOTE_REFUSALS, DATED_NOTES_WORDS } from "./dated-note-words";
import { writeDatedNote } from "./dated-notes";
import { DATED_NOTE } from "./note-rules";

const NOW = new Date("2026-12-10T18:00:00Z");
const write = (day: string, text: string) => writeDatedNote({ hostId: "h", customerId: "c", day, text, now: NOW });
/** What a refused write was refused with. */
const refused = async (day: string, text: string) => {
  try {
    await write(day, text);
  } catch (error) {
    return error;
  }
  return null;
};
const body = async (response: Response) => (await response.json()) as { said?: string; error?: { code: string; message: string } };

describe("a host's notes with a date, as the server says them (plans/171, part 3, piece 3s)", () => {
  it("are two areas, and each holds sentences only", () => {
    expect(AREAS["dated-notes"]).toBe(DATED_NOTES_WORDS);
    expect(AREAS["dated-note-refusals"]).toBe(DATED_NOTE_REFUSALS);
    expect(sentencesOf(DATED_NOTES_WORDS)).toHaveLength(Object.keys(DATED_NOTES_WORDS).length);
    expect(sentencesOf(DATED_NOTE_REFUSALS)).toHaveLength(Object.keys(DATED_NOTE_REFUSALS).length);
    expect(Object.keys(DATED_NOTES_WORDS)).toHaveLength(8);
    expect(Object.keys(DATED_NOTE_REFUSALS)).toHaveLength(5);
  });

  it("English is, word for word, what the old list of words wrote", () => {
    expect(DATED_NOTES_WORDS.title).toBe("Notes with a date");
    expect(DATED_NOTES_WORDS.hint).toBe("A note shows on your calendar on its day. Only you can see it.");
    expect(say(DATED_NOTES_WORDS.text, { name: "Sam Lee" }, "en")).toBe("Note about Sam Lee for that day");
    expect(DATED_NOTES_WORDS.add).toBe("Add note");
    expect(DATED_NOTES_WORDS.saved).toBe("The note was saved. It will show on your calendar on that day.");
    expect(DATED_NOTES_WORDS.removed).toBe("The note was removed.");
    expect(DATED_NOTES_WORDS.gone).toBe("That note is no longer there.");
    // (Read from the area "sign-in": a sentence stands once.)
    expect(SIGN_IN_WORDS.wentWrong).toBe("Something went wrong. Please try again.");
    expect(Object.values(DATED_NOTES_WORDS)).not.toContain(SIGN_IN_WORDS.wentWrong);
    // `${error.message} ${"Nothing was saved."}`.
    expect(say(DATED_NOTES_WORDS.notSaved, { refusal: "Choose the day for this note." }, "en")).toBe("Choose the day for this note. Nothing was saved.");
  });

  it("a refused note says the sentence it always said, and knows which one it is", async () => {
    const noDay = await refused("not a day", "Wish him luck");
    expect(noDay).toBeInstanceOf(NoteError);
    expect((noDay as NoteError).message).toBe("Choose the day for this note.");
    expect(isRefusal(noDay, DATED_NOTE_REFUSALS.noDay)).toBe(true);
    const past = await refused("2026-12-01", "Wish him luck");
    expect((past as NoteError).message).toBe("The day of a note must be today or later.");
    expect(isRefusal(past, DATED_NOTE_REFUSALS.past)).toBe(true);
    const empty = await refused("2026-12-20", "   ");
    expect((empty as NoteError).message).toBe("Write what the note should say.");
    expect(isRefusal(empty, DATED_NOTE_REFUSALS.empty)).toBe(true);
    const tooLong = await refused("2026-12-20", "x".repeat(DATED_NOTE.max + 1));
    expect((tooLong as NoteError).message).toBe("A note with a date can be up to 300 characters.");
    expect(isRefusal(tooLong, DATED_NOTE_REFUSALS.tooLong)).toBe(true);
    expect((tooLong as NoteError).values).toEqual({ max: 300 });
    const tooMany = new NoteError(DATED_NOTE_REFUSALS.tooMany, { most: DATED_NOTE.most });
    expect(tooMany.message).toBe("You can keep 50 notes with a date at a time. Remove one first.");
    // Nothing of the two areas is translated yet: another language still reads the English, counted the English way.
    expect(refusalSaid(tooLong as NoteError, "de")).toBe("A note with a date can be up to 300 characters.");
    expect(refusalSaid(tooMany, "fr")).toBe("You can keep 50 notes with a date at a time. Remove one first.");
  });

  it("a translation may put its words in another order", () => {
    const german = translated(DATED_NOTES_WORDS, {
      text: [DATED_NOTES_WORDS.text, "Für diesen Tag: Notiz über {name}"],
      notSaved: [DATED_NOTES_WORDS.notSaved, "Nichts wurde gespeichert. {refusal}"],
    });
    expect(say(german.text, { name: "Sam Lee" }, "de")).toBe("Für diesen Tag: Notiz über Sam Lee");
    expect(say(german.notSaved, { refusal: "Wähle den Tag der Notiz." }, "de")).toBe("Nichts wurde gespeichert. Wähle den Tag der Notiz.");
    const limits = translated(DATED_NOTE_REFUSALS, { tooMany: [DATED_NOTE_REFUSALS.tooMany, "Entferne zuerst eine: du kannst {most, plural, one {# Notiz} other {# Notizen}} mit Datum behalten."] });
    expect(say(limits.tooMany, { most: 1 }, "de")).toBe("Entferne zuerst eine: du kannst 1 Notiz mit Datum behalten.");
    expect(say(limits.tooMany, { most: 50 }, "de")).toBe("Entferne zuerst eine: du kannst 50 Notizen mit Datum behalten.");
  });

  it("the phone apps are sent the form as before: the same words, the same shape", () => {
    expect(datedNotesPart("Sam Lee", [{ id: "n1", day: "2026-12-12", text: "Exam today, wish him luck" }])).toEqual({
      title: "Notes with a date",
      hint: "A note shows on your calendar on its day. Only you can see it.",
      day: "Day",
      text: "Note about Sam Lee for that day",
      add: "Add note",
      remove: "Remove",
      list: [{ id: "n1", day: "2026-12-12", dayWords: "Sat, Dec 12, 2026", text: "Exam today, wish him luck" }],
    });
    // In another language the shape is the same, and a note's day, drawn alone, is written that language's way at once.
    const german = datedNotesPart("Sam Lee", [{ id: "n1", day: "2026-12-12", text: "Exam today" }], "de");
    expect(Object.keys(german)).toEqual(["title", "hint", "day", "text", "add", "remove", "list"]);
    expect(german.list[0].dayWords).not.toBe("Sat, Dec 12, 2026");
    expect(german.list[0].text).toBe("Exam today");
  });

  it("the two steps answer the app as before, in the asker's language", async () => {
    const noDay = await writeDatedNoteFor("h", "c", { day: "", text: "Wish him luck" }, "en");
    expect(noDay.status).toBe(400);
    expect(await body(noDay)).toEqual({ error: { code: "not_valid", message: "Choose the day for this note. Nothing was saved." } });
    // What is no text is read as nothing typed.
    expect((await body(await writeDatedNoteFor("h", "c", { day: "2099-01-01", text: 7 }, "en"))).error?.message).toBe("Write what the note should say. Nothing was saved.");
    expect((await body(await writeDatedNoteFor("h", "c", null, "en"))).error?.message).toBe("Choose the day for this note. Nothing was saved.");
    // Another failure (here: no database) is never shown as it is.
    const broken = await writeDatedNoteFor("h", "c", { day: "2099-01-01", text: "Wish him luck" }, "en");
    expect(await body(broken)).toEqual({ error: { code: "not_valid", message: "Something went wrong. Please try again." } });
    // "Remove" with what is no note's id: that note is not there.
    expect(await body(await removeDatedNoteFor("h", { id: "n1" }, () => true, "en"))).toEqual({ error: { code: "not_valid", message: "That note is no longer there." } });
    expect((await body(await removeDatedNoteFor("h", null, () => true, "de"))).error?.message).toBe("That note is no longer there.");
    // Nothing is translated yet, so a German asker still reads the English sentences, whole.
    expect((await body(await writeDatedNoteFor("h", "c", { day: "", text: "x" }, "de"))).error?.message).toBe("Choose the day for this note. Nothing was saved.");
  });

  it("the notice after \"Remove\" on her calendar is said again on the home page in her language", () => {
    const german = translated(DATED_NOTES_WORDS, { removed: [DATED_NOTES_WORDS.removed, "Die Notiz wurde entfernt."], gone: [DATED_NOTES_WORDS.gone, "Diese Notiz gibt es nicht mehr."] });
    const again = saidAgain([[DATED_NOTES_WORDS, german]], {}, "de");
    expect(again("The note was removed.")).toBe("Die Notiz wurde entfernt.");
    expect(again("That note is no longer there.")).toBe("Diese Notiz gibt es nicht mehr.");
    // A notice of another page is shown as it came.
    expect(again("Your request was sent.")).toBe("Your request was sent.");
  });
});
