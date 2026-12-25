/**
 * A host's own words with a "no", with times she proposes for a request, and with an invitation
 * (plans/155-away-pause-invitation-and-note.md, rules 23 to 30): optional, one way, up to the length of the note a
 * customer writes with his request. The words are kept on the request or the proposal, apart from Creator Blvd's
 * message, and drawn under it as hers. They are never part of an email or of an alert on a phone.
 *
 * Pure: the limit, the sentences, and the tidying of what she typed.
 */
import { HOST_REQUESTS_WORDS as W } from "@/lib/home/host-requests-words";
import { say } from "@/lib/home/say";
import { VIDEO_WORDS } from "@/lib/posts/video-words";
import { HOST_REQUEST_REFUSALS } from "./host-request-refusals";
import { LIMITS } from "./rules";

/**
 * The same sentences in English, in the form they had before these screens could be said in a language: for the
 * messages from the app that carry her note (part 4), for the check scripts, and for "Report". A moved screen reads
 * the area "host-requests" in the reader's language (src/lib/home/host-requests-words.ts; plans/171, part 3, piece
 * 3o). Never listed as an area: it holds a function.
 */
export const HOST_NOTE_WORDS = {
  /** The small button in the form of times she proposes, and of an invitation. */
  add: W.noteAdd,
  /** The empty field in the box "Decline" opens: nothing to unfold there (the founder, 21 December 2026). */
  box: W.noteBox,
  /** The field's name, for a screen reader. */
  field: W.noteField,
  /** Under Creator Blvd's own sentence: her words, as hers. */
  wrote: (hostName: string, text: string) => say(W.wrote, { host: hostName, text }, "en"),
  /** Under her words, the way to the report form: the word of a video's "Report" (the area "videos"), which every screen now reads from there. */
  report: VIDEO_WORDS.report,
  /** What a note that is too long is refused with (the area "host-request-refusals"), in English. */
  tooLong: say(HOST_REQUEST_REFUSALS.noteTooLong, { max: LIMITS.noteMax }, "en"),
} as const;

/**
 * What she typed, as it is kept: one line, trimmed; null for nothing. `undefined` for a note that is too long: the
 * caller refuses the whole step with `HOST_REQUEST_REFUSALS.noteTooLong`, and nothing is cut off without her knowing. A line
 * break becomes one space, as the note is drawn as one quoted line; it also counts as one character, however the
 * form sent it (a browser's form sends a line break as two characters, which made 300 typed characters 301).
 */
export function hostNoteOf(raw: unknown): string | null | undefined {
  const text = typeof raw === "string" ? raw.replace(/\s+/g, " ").trim() : "";
  if (text === "") return null;
  return text.length > LIMITS.noteMax ? undefined : text;
}
