/**
 * The sentence a form was answered with ("Sent. …"), handed to the screen that opens right after it
 * (plans/131-propose-all-free-times.md, part 3). It is kept in memory for a few seconds and never travels in a
 * link: a link can be written by anyone, and its words would stand in the app as if the app had said them.
 */
const SHOWN_FOR_MS = 10_000;
let kept: { id: string; words: string; at: number; about: string | null } | null = null;

/** Keeps the sentence for the screen of this id. `about`: the request it is about, where the next screen is a list that still holds it. */
export function keepSaid(id: string, words: string, now = Date.now(), about: string | null = null): void {
  kept = { id, words, at: now, about };
}

/** The sentence kept for this id a moment ago, or nothing. */
export function saidFor(id: string | null, now = Date.now()): string | null {
  return kept !== null && kept.id === id && now - kept.at >= 0 && now - kept.at < SHOWN_FOR_MS ? kept.words : null;
}

/** "Instagram unlinked.", for her photo screen, which opens by itself when her photo went with the account (the founder, 30 December 2026). */
export const HOST_PHOTO_SAID = "host-photo";

/** The sentence a form on its own screen was answered with, for the list of requests it came from (plans/156-propose-in-its-own-box.md). */
export const REQUESTS_SAID = "requests";

/** The same with the request it is about, and it is then forgotten: said once, by the screen that came to the front first. */
export function takeSaid(id: string, now = Date.now()): { words: string; about: string | null } | null {
  const words = saidFor(id, now);
  if (words === null || kept === null) return null;
  const taken = { words, about: kept.about };
  kept = null;
  return taken;
}
