/**
 * What the identity check says where its sentences come from two areas, in a reader's language
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3g). The rules are in ./identity-words.ts; this
 * file reads the translation files for them.
 *
 * For the server only.
 */
import type { Language } from "@/lib/home/languages";
import { words } from "@/words/areas";
import type { HostIdStand } from "./identity-rules";
import { idNeededWith, type IdNeeded, type IdNeededLine } from "./identity-words";

/**
 * "Verify who I am": the name of the check's page, and the words of every way to it. The request box says it
 * already (the area "booking"), and a sentence stands once.
 */
export const idCheckTitle = (language: Language): string => words(language, "booking").confirmId.button;

/**
 * For a host who has not passed the check yet: the line that stands where a button would be, and the words of the
 * way to the check (`idNeededWith`). `line`: "toAccept" in the place of the Accept button, "toUse" beside a switch
 * or a form that is greyed out. Null for a host who has passed.
 */
export function idNeededSaid(stand: HostIdStand, line: IdNeededLine, language: Language): IdNeeded | null {
  const said = words(language, "id-check");
  return idNeededWith({ needed: said.needed, ageRefused: said.ageRefused, button: idCheckTitle(language) }, stand, line, language);
}
