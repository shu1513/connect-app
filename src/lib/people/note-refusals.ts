/**
 * What the server refuses with when a host saves a note about a person or about a call
 * (plans/139-a-persons-box-and-notes.md, plans/164-we-talked.md), in a person's language
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3t): the area "notes-refusals".
 *
 * Each is thrown as `new NoteError(NOTE_REFUSALS.entry, { values })`, deep inside the step that holds both
 * calendars' locks, where nobody knows who reads. The page or the phone apps' door that catches it says the same
 * sentence in the reader's language (`refusalSaid`, src/words/said.ts).
 *
 * Sentences only. Only the server says them: the phone apps are sent the finished sentence.
 */
export const NOTE_REFUSALS = {
  /** `max`: the most characters a note may have. */
  tooLong: "{max, plural, one {A note can be up to # character.} other {A note can be up to # characters.}}",
  /** Her note for one call (plans/164, rule 14). */
  notYourCall: "You can keep a note only for a call you hosted, once it has ended.",
  /** Anything she keeps about a person: her notepad, a note with a date, a reminder. */
  notYourCustomer: "You can keep a note only about someone who has asked you for a call.",
  /** The stored note is no longer what the page that wants to save was showing. */
  changed: "This note was changed somewhere else. Copy what you typed, then reload the page to see the newer note.",
} as const;
export type NoteRefusals = typeof NOTE_REFUSALS;
