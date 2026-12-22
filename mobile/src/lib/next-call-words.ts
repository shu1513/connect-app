/**
 * The words of "Next call with …" (plans/157-next-call-first.md), as the server sent them for one call: the
 * title, "Skip", and what is said once a request has reached her. They are kept here, in memory, and never
 * travel in a screen's address: a link from outside the app can name a call and a host, but it can put no words
 * of its own on a screen (the security read of part 2). Only the latest call's words are kept.
 */
export type NextCallWords = { handle: string; title: string; skip: string; sent: string; /** The length that has times, as the server found it. */ length?: number; mlength?: number };

let held: { call: string; words: NextCallWords } | null = null;

export function holdNextCall(call: string, words: NextCallWords): void {
  held = { call, words };
}

/** The words kept for this call, or null: then the screen is an ordinary one. */
export function nextCallWords(call: unknown): NextCallWords | null {
  return typeof call === "string" && held !== null && held.call === call ? held.words : null;
}
