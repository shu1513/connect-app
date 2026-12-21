/**
 * A host's own words with a "no", with times she proposes for a request, and with an invitation
 * (plans/155-away-pause-invitation-and-note.md, rules 23 to 30): optional, one way, up to the length of the note a
 * customer writes with his request. The words are kept on the request or the proposal, apart from Creator Blvd's
 * message, and drawn under it as hers. They are never part of an email or of an alert on a phone.
 *
 * Pure: the limit, the sentences, and the tidying of what she typed.
 */
import { LIMITS } from "./rules";

export const HOST_NOTE_WORDS = {
  /** The small button in the form of times she proposes, and of an invitation. */
  add: "Add a note",
  /** The empty field in the box "Decline" opens: nothing to unfold there (the founder, 21 December 2026). */
  box: "Add a note (optional)",
  /** The field's name, for a screen reader. */
  field: "Note",
  /** Under Creator Blvd's own sentence: her words, as hers. */
  wrote: (hostName: string, text: string) => `${hostName} wrote: “${text}”`,
  report: "Report",
  tooLong: `A note can have up to ${LIMITS.noteMax} characters.`,
} as const;

/**
 * What she typed, as it is kept: one line, trimmed; null for nothing. `undefined` for a note that is too long: the
 * caller refuses the whole step with `HOST_NOTE_WORDS.tooLong`, and nothing is cut off without her knowing. A line
 * break becomes one space, as the note is drawn as one quoted line; it also counts as one character, however the
 * form sent it (a browser's form sends a line break as two characters, which made 300 typed characters 301).
 */
export function hostNoteOf(raw: unknown): string | null | undefined {
  const text = typeof raw === "string" ? raw.replace(/\s+/g, " ").trim() : "";
  if (text === "") return null;
  return text.length > LIMITS.noteMax ? undefined : text;
}
