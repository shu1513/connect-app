/**
 * A host's notes page, the part the website and the phone apps share (plans/139-a-persons-box-and-notes.md): its
 * words, how a note's text is stored, and the rules of the date line after a call. No database and no page in it.
 *
 * It lies in this folder because the phone app's bundler reads only this one, app-door and connection: it must
 * import nothing from outside them. The website reads it through src/lib/people/note-rules.ts.
 */
import { monthSaid, plainDaySaid } from "./day-names";
import { ENGLISH, type Language } from "./languages";
import { leftSaid, NOTES_WORDS } from "./notes-words";
import { notesWithSaid, PERSON_WORDS } from "./person-words";
import { SIGN_IN_WORDS } from "./sign-in-words";

/**
 * A note as it is stored. Plain text: no control or invisible characters; line breaks are kept;
 * nothing at the ends.
 *
 * A save goes through only if the stored note is still what the page showed, and what the page
 * showed is tidied with this before it is compared. So tidying a tidied note must change nothing.
 */
export function tidyNote(raw: string): string {
  return raw
    .replace(/\r\n?/g, "\n")
    .replace(/[^\P{Cc}\n]/gu, " ")
    .replace(/[\p{Cf}\p{Zl}\p{Zp}]/gu, " ")
    .trim();
}

/**
 * The words of a host's notes page (plans/139-a-persons-box-and-notes.md) in English, as they were before the page
 * was said in the reader's language (plans/171, part 3, piece 3t). The page itself, on the website and in the phone
 * apps, now says the area "notes" (./notes-words.ts). This object stays, each entry built on that area's English
 * and on the areas that already held a sentence ("My notes with Sam": "person"; "Saving…" and "Something went
 * wrong. Please try again.": "sign-in"), for a sibling piece's screen that still reads it until the pieces are
 * joined (a call's row in the apps).
 */
export const NOTE_PAGE_WORDS = {
  /** The small word over the page. */
  label: NOTES_WORDS.label,
  thisCall: NOTES_WORDS.thisCall,
  /** Grey, in an empty page. */
  empty: NOTES_WORDS.empty,
  /** Grey, under a page that has text: a touch puts the cursor at the end. */
  add: NOTES_WORDS.add,
  saving: SIGN_IN_WORDS.saving,
  saved: NOTES_WORDS.saved,
  /** What a screen reader hears for the page and for the pencil that opens it: the heading her note has everywhere. */
  about: (name: string) => notesWithSaid(PERSON_WORDS, name, ENGLISH),
  left: (left: number) => leftSaid(NOTES_WORDS, left, ENGLISH),
  /** After a refusal: what she typed stays in the page. */
  kept: NOTES_WORDS.kept,
  signedOut: NOTES_WORDS.signedOut,
  someoneElse: NOTES_WORDS.someoneElse,
  wentWrong: SIGN_IN_WORDS.wentWrong,
  /** Asked before a link inside Connect is followed while a change is not saved yet. */
  leave: NOTES_WORDS.leave,
} as const;

/**
 * A call's day as the date line of a note says it, "Dec 10, 2026": written the American way, in the time zone of whoever writes (rule 7).
 *
 * This line is written INTO the note, stored with it, and compared with it later (`noteToSave`, `withDayLine`). So
 * it is the American way in every language, for good (plans/171, part 3, rule 6; piece 3a): were it written in the
 * host's language, a note saved in German and opened in English would get a second line for the same call. Where
 * a note is only SHOWN, `noteShown` below writes the line the reader's way.
 */
export function noteDayLine(callAt: Date): string {
  return callAt.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

// Only the form `noteDayLine` writes ("Jan 4, 2027"): a line she typed herself another way ("Jan 04, 2027") is left as she typed it.
const DAY_LINE = /^([A-Z][a-z]{2}) ([1-9]\d?), (\d{4})$/;

/** The plain day a stored date line names: "Dec 10, 2026" is "2026-12-10". Null for every other line, and for a day that is none ("Feb 30, 2026"). */
export function dayOfNoteLine(line: string): string | null {
  const found = DAY_LINE.exec(line);
  if (!found) return null;
  const month = Array.from({ length: 12 }, (_, at) => monthSaid(at + 1, "short", ENGLISH)).indexOf(found[1]) + 1;
  if (month === 0) return null;
  const day = `${found[3]}-${String(month).padStart(2, "0")}-${found[2].padStart(2, "0")}`;
  const read = new Date(`${day}T12:00:00Z`);
  return !Number.isNaN(read.getTime()) && read.toISOString().slice(0, 10) === day ? day : null;
}

/**
 * A stored note as it is SHOWN where it cannot be changed (the latest note over a call, a folded note in a list):
 * each line that is a date line as `noteDayLine` writes it is written the reader's way ("10. Dez. 2026"), and
 * every other line stays the letters she typed. English is the stored text itself, to the letter.
 *
 * Never for the page she writes in: what stands in that box is what is saved, and the stored line must stay as it
 * is. Nothing that is stored or compared goes through here.
 */
export function noteShown(text: string, language: Language, own?: string | null): string {
  if (language === ENGLISH) return text;
  return text
    .split("\n")
    .map((line) => {
      const day = dayOfNoteLine(line);
      return (day && plainDaySaid(day, "shortYear", language, own)) || line;
    })
    .join("\n");
}

/**
 * A note as it is saved from a page that wrote a date line into it (rule 7): tidied, and without that line while
 * nothing but empty space follows it. So a date line the page wrote in is never saved bare, also after she typed
 * under it and deleted that again. `dayLine`: the line the page wrote in, or null when it wrote none.
 */
export function noteToSave(raw: string, dayLine: string | null): string {
  const tidy = tidyNote(raw);
  if (dayLine === null) return tidy;
  if (tidy === dayLine) return "";
  // Only the page's own line is left out: with the same date on two lines, the last one is hers, typed by hand.
  const own = tidy.endsWith(`\n${dayLine}`) && tidy.split("\n").filter((line) => line === dayLine).length === 1;
  return own ? tidyNote(tidy.slice(0, -dayLine.length)) : tidy;
}

/**
 * A note with a call's date line written in at its end, for the cursor to stand under; or null when it is not to
 * be written: a line of the note is that date already, or it would not fit with room to type (rule 7).
 */
export function withDayLine(raw: string, dayLine: string, max: number): string | null {
  if (tidyNote(raw).split("\n").includes(dayLine)) return null;
  const before = raw.trimEnd();
  const next = before === "" ? `${dayLine}\n` : `${before}\n\n${dayLine}\n`;
  return next.length < max ? next : null;
}
