/**
 * Staff's notes about a person (plans/178-admin-for-a-support-team.md, part 4): the rules that need no database.
 */

/** How long one note can be. */
export const NOTE_MAX = 2000;
/** How many notes stand open on the person's page; the older ones are folded under them. */
export const NOTES_OPEN = 5;
/** How many notes the person's page reads at most, newest first. */
export const NOTES_READ = 200;

/**
 * A note as it is kept, or why it cannot be kept: without the space around it, and each line break as one
 * character (a form sends two, and the box in the browser counts one against its limit). The "null" character,
 * which the database refuses, is left out.
 */
export function noteText(typed: string): { text: string } | { problem: string } {
  const text = typed.replace(/\u0000/g, "").replace(/\r\n?/g, "\n").trim();
  if (text === "") return { problem: "Write the note first. Nothing was added." };
  if (text.length > NOTE_MAX) return { problem: `A note can be up to ${NOTE_MAX.toLocaleString("en-US")} characters long. Nothing was added.` };
  return { text };
}

/** A note's number as the form makes it. Written any other way it is refused: the database reads other spellings of the same number. */
export function isNoteNumber(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id);
}
