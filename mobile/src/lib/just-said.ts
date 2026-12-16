/**
 * The sentence a form was answered with ("Sent. …"), handed to the screen that opens right after it
 * (plans/131-propose-all-free-times.md, part 3). It is kept in memory for a few seconds and never travels in a
 * link: a link can be written by anyone, and its words would stand in the app as if the app had said them.
 */
const SHOWN_FOR_MS = 10_000;
let kept: { id: string; words: string; at: number } | null = null;

/** Keeps the sentence for the screen of this id. */
export function keepSaid(id: string, words: string, now = Date.now()): void {
  kept = { id, words, at: now };
}

/** The sentence kept for this id a moment ago, or nothing. */
export function saidFor(id: string | null, now = Date.now()): string | null {
  return kept !== null && kept.id === id && now - kept.at >= 0 && now - kept.at < SHOWN_FOR_MS ? kept.words : null;
}
