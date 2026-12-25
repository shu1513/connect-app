/**
 * A host's notes with a date (plans/69-home-page-in-order.md, decision 3: "Sam has an exam on 12 Dec, wish him
 * luck"), as the server says them (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3s): the words of
 * the small form the phone apps are sent beside her notepad, what writing and removing a note answer with, and
 * what writing one is refused with.
 *
 * Two areas. "dated-notes": the form and its answers. One of them, "That note is no longer there.", also travels
 * to her home page as a notice after "Remove" on her calendar, and is said again there in her language.
 * "dated-note-refusals": what `writeDatedNote` (./dated-notes.ts) throws.
 *
 * Not here, because each already stands in another area and a sentence stands once: the form's "Day" (the area
 * "hours"), "Remove" (the area "cards") and "Something went wrong. Please try again." (the area "sign-in"). What
 * her calendar itself says about a note ("Note: Sam", "My note") is the calendar's (the area "host-calendar",
 * src/lib/home/host-calendar-words.ts).
 *
 * Sentences only. Only the server says them: the phone apps do not carry these areas.
 */
export const DATED_NOTES_WORDS = {
  /** The small form, as the phone apps are sent it. `name`: the customer. */
  title: "Notes with a date",
  hint: "A note shows on your calendar on its day. Only you can see it.",
  text: "Note about {name} for that day",
  add: "Add note",
  /** What the two steps answer with. */
  saved: "The note was saved. It will show on your calendar on that day.",
  removed: "The note was removed.",
  /** "Remove" on a note that is gone already, or is hidden from her right now. */
  gone: "That note is no longer there.",
  // (Something else failed: "Something went wrong. Please try again." of the area "sign-in".)
  /** What the phone apps are told when a note is refused: the refusal's own sentence (`refusal`), and that nothing was written. */
  notSaved: "{refusal} Nothing was saved.",
} as const;

export type DatedNotesWords = typeof DATED_NOTES_WORDS;

/** What writing a note with a date is refused with. `max`: the most characters of one note; `most`: how many she can keep that are not yet past. */
export const DATED_NOTE_REFUSALS = {
  noDay: "Choose the day for this note.",
  past: "The day of a note must be today or later.",
  empty: "Write what the note should say.",
  tooLong: "A note with a date can be up to {max, plural, one {# character} other {# characters}}.",
  tooMany: "You can keep {most, plural, one {# note} other {# notes}} with a date at a time. Remove one first.",
} as const;
