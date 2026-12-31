import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AREAS } from "@/words/areas";
import { NOTE_PAGE_WORDS } from "./note-page";
import { earlierCallsSaid, leftSaid, NOTES_WORDS, forFutureCallsSaid } from "./notes-words";
import { say } from "./say";
import { markedEnglish } from "./translated";

/** A page's or a screen's source as its sentences read: line breaks and indentation gone. */
const read = (path: string) => readFileSync(path, "utf8").replace(/\s+/g, " ");

const W = NOTES_WORDS;

describe("a host's notes in English, word for word (plans/171, part 3, piece 3t)", () => {
  it("the page's own words, to the letter", () => {
    expect([W.label, W.thisCall, W.empty, W.add, W.saved, W.showMore]).toEqual(["Notes", "My notes on this call", "Write a note…", "Add a note…", "Saved", "Show more"]);
    expect(forFutureCallsSaid(W, "Sam Lee", "en")).toBe("Anything that helps my future calls with Sam Lee");
    expect([W.kept, W.signedOut, W.someoneElse, W.leave]).toEqual([
      "Your last change was not saved. What you typed is still here.",
      "You are not signed in any more. Copy what you typed, sign in again, and write it in then.",
      "Someone else is signed in on this device now. Copy what you typed, sign in again as yourself, and write it in then.",
      "Your note is not saved yet. Leave this page?",
    ]);
  });

  it("what is counted is one whole sentence, for one and for more", () => {
    expect([leftSaid(W, 1, "en"), leftSaid(W, 12, "en"), leftSaid(W, 0, "en")]).toEqual(["1 character left.", "12 characters left.", "0 characters left."]);
    expect([earlierCallsSaid(W, 1, "en"), earlierCallsSaid(W, 4, "en")]).toEqual(["1 earlier call", "4 earlier calls"]);
    expect(say(W.callNote, { title: "My notes with Sam", day: "Dec 2" }, "en")).toBe("My notes with Sam, Dec 2");
  });

  it("the older names still give the same English, for the screen of another piece", () => {
    expect([NOTE_PAGE_WORDS.label, NOTE_PAGE_WORDS.thisCall, NOTE_PAGE_WORDS.empty, NOTE_PAGE_WORDS.add, NOTE_PAGE_WORDS.saving, NOTE_PAGE_WORDS.saved]).toEqual(["Notes", "My notes on this call", "Write a note…", "Add a note…", "Saving…", "Saved"]);
    expect([NOTE_PAGE_WORDS.about("Sam"), NOTE_PAGE_WORDS.left(1), NOTE_PAGE_WORDS.left(12), NOTE_PAGE_WORDS.wentWrong]).toEqual(["My notes with Sam", "1 character left.", "12 characters left.", "Something went wrong. Please try again."]);
    expect([NOTE_PAGE_WORDS.kept, NOTE_PAGE_WORDS.signedOut, NOTE_PAGE_WORDS.someoneElse, NOTE_PAGE_WORDS.leave]).toEqual([W.kept, W.signedOut, W.someoneElse, W.leave]);
  });

  it("the area is listed and holds sentences only", () => {
    expect(AREAS.notes).toBe(NOTES_WORDS);
    expect(Object.values(NOTES_WORDS).every((sentence) => typeof sentence === "string")).toBe(true);
    const all = Object.values(NOTES_WORDS).join(" ").toLowerCase();
    for (const word of ["project", "contribut", "diary", " tip", "donat", "free"]) expect(all, word).not.toContain(word);
  });

  it("the page, the steps that save and the apps' screens say them from the area", () => {
    // The website's parts are drawn in the browser, which holds no translations: the page hands them the words once.
    expect(read("src/app/layout.tsx")).toContain("<NotesSaid said={notesSaid(language)}>");
    const handed = read("src/lib/people/notes-said.ts");
    for (const area of ['words(language, "notes")', 'words(language, "person")', 'words(language, "people")', 'words(language, "we-talked")', 'words(language, "sign-in")']) expect(handed, area).toContain(area);
    const page = read("src/components/note-page.tsx");
    for (const said of ["useNotesSaid()", "said.notes.label", "said.notes.saved", "said.notes.add", "said.notes.empty", "said.notes.kept", "said.notes.leave", "said.signIn.saving", "said.signIn.wentWrong", "leftSaid(said.notes,", "earlierCallsSaid(said.notes,"]) expect(page, said).toContain(said);
    const latest = read("src/components/latest-note.tsx");
    for (const said of ["said.notes.showMore", "said.notes.add", "notesWithSaid(said.person, name, language)", "noteShown(note.text, language)"]) expect(latest, said).toContain(said);
    for (const source of [page, latest, read("src/components/about-customer.tsx"), read("src/components/customer-videos.tsx")]) for (const gone of ["NOTE_PAGE_WORDS", "plans/171, part 3"]) expect(source, gone).not.toContain(gone);
    expect(read("src/app/contacts/actions.ts")).toContain('words(language, "notes")');
    expect(read("src/app/calls/[id]/results/page.tsx")).toContain('words(language, "notes").thisCall');
    expect(read("src/app/calls/[id]/results/page.tsx")).toContain('prompt={forFutureCallsSaid(words(language, "notes"), otherName, language)}');
    const screen = read("mobile/src/requests/note-page.tsx");
    for (const said of ['useWords("notes")', 'useWords("sign-in").saving', "said.label", "said.saved", "said.add", "said.empty", "said.callNote", "leftSaid(said,", "earlierCallsSaid(said,", "${unreachable()} ${kept}"]) expect(screen, said).toContain(said);
    for (const gone of ["NOTE_PAGE_WORDS", "HOST_READS", "ENGLISH", "UNREACHABLE", "earlierCallsWords"]) expect(screen, gone).not.toContain(gone);
    const beside = read("mobile/src/home/we-talked.tsx");
    for (const said of ["said.showMore", "said.add", "pageSaid(said, name, language)", "noteShown(note.text, language, ownTagNow())"]) expect(beside, said).toContain(said);
    for (const gone of ["NOTE_PAGE_WORDS", ">Show more<", "pageWords(", "plans/171, part 3"]) expect(beside, gone).not.toContain(gone);
    expect(read("mobile/src/app/results.tsx")).toContain("notesWords.thisCall");
    expect(read("mobile/src/app/results.tsx")).toContain("page.ownNoteHint");
  });
});

describe("a host's notes in another language", () => {
  // A made-up translation, with its blanks in another order.
  const made = {
    ...NOTES_WORDS,
    left: "{left, plural, one {Noch # Zeichen.} other {Noch # Zeichen.}}",
    earlierCalls: "{count, plural, one {# früherer Anruf} other {# frühere Anrufe}}",
    callNote: "{day}: {title}",
  } as unknown as typeof NOTES_WORDS;

  it("each sentence is filled in its own order", () => {
    expect([leftSaid(made, 1, "de"), leftSaid(made, 4999, "de")]).toEqual(["Noch 1 Zeichen.", "Noch 4.999 Zeichen."]);
    expect([earlierCallsSaid(made, 1, "de"), earlierCallsSaid(made, 4, "de")]).toEqual(["1 früherer Anruf", "4 frühere Anrufe"]);
    expect(say(made.callNote, { title: "Meine Notizen mit Sam", day: "2. Dez." }, "de")).toBe("2. Dez.: Meine Notizen mit Sam");
  });

  it("while a sentence waits for its translation it counts the English way", () => {
    const waiting = Object.fromEntries(Object.entries(NOTES_WORDS).map(([name, sentence]) => [name, markedEnglish(sentence)])) as unknown as typeof NOTES_WORDS;
    expect([leftSaid(waiting, 0, "fr"), leftSaid(waiting, 1, "fr")]).toEqual(["0 characters left.", "1 character left."]);
    expect(earlierCallsSaid(waiting, 0, "fr")).toBe("0 earlier calls");
  });
});
