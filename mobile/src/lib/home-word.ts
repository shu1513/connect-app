/**
 * One sentence kept for the screen a person is sent back to (plans/61-walk-findings.md): when
 * something was switched off under their finger (the "Messages" place, "Delete my account"), the
 * screen they land on says why. That is the home screen, or the "18 and terms" step for someone
 * who opened "Delete my account" from there. It is said once: the screen forgets it when it is left.
 */
import { useSyncExternalStore } from "react";

let word: string | null = null;
const listeners = new Set<() => void>();

function set(next: string | null) {
  if (word === next) return;
  word = next;
  for (const listener of listeners) listener();
}

/** Keeps a sentence for the home screen to say. */
export function sayOnHome(words: string) {
  set(words);
}

/** The home screen has been left (or somebody else signed in): the sentence has been said. */
export function forgetHomeWord() {
  set(null);
}

/** The sentence the home screen has to say, if any. */
export function useHomeWord(): string | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => word,
  );
}
