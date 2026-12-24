/**
 * The areas: which object of English sentences belongs to which translation file
 * (plans/171-the-app-in-your-language.md). `account` here means `src/words/<language>/account.json`.
 *
 * An area is added here in the same change that makes its sentences translatable. The server asks
 * for an area's sentences by its name through `words`, so a name and its English object can never
 * be paired wrongly at one of the many places that use them; and `npm run words:waiting` walks
 * this list to say what a round of translating has to write.
 *
 * For the server only (it reads the disk through src/lib/words.ts): never import it from a file
 * that runs in a browser or in the phone app.
 */
import type { Language } from "@/lib/home/languages";
import { wordsIn } from "@/lib/words";

export const AREAS = {} as const satisfies Record<string, unknown>;

export type Area = keyof typeof AREAS;

/** The sentences of an area in a language: English where a sentence has no translation that is up to date. */
export function words<Name extends Area>(language: Language, area: Name): (typeof AREAS)[Name] {
  return wordsIn(language, area, AREAS[area]);
}
