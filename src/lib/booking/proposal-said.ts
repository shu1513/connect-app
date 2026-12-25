/**
 * Everything "Propose another time", a proposal's page and moving a call say, in one reader's language
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3p): the areas of this piece, and the few words
 * that stand in another area because they were written there first.
 *
 * A page asks with the language of the person looking (`viewerLanguage`), a door address with `asked.language`.
 * The functions that pick and fill a sentence take what this hands out (./proposal-words.ts).
 *
 * For the server only: it reads the translation files.
 */
import type { Language } from "@/lib/home/languages";
import { words } from "@/words/areas";
import type { ProposalSaid } from "./proposal-words";

export function proposalSaid(language: Language): ProposalSaid {
  return {
    language,
    proposal: words(language, "proposal"),
    move: words(language, "move-call"),
    terms: words(language, "move-terms"),
    refusals: words(language, "proposal-refusals"),
    form: words(language, "propose-form"),
    close: words(language, "home-calendar").close,
    remove: words(language, "cards").remove,
    open: words(language, "home").open,
    time: words(language, "time"),
    zones: words(language, "zones"),
    wentWrong: words(language, "request-refusals").wentWrong,
  };
}
