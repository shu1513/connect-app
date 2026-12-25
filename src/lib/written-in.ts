import { words } from "@/words/areas";
import { EMAIL_FRAME } from "./email-frame-words";
import { ENGLISH, type Language } from "./home/languages";

/**
 * Whether what the app writes to a person has been translated into this language yet. An email is made of whole
 * sentences from several groups, some of them shared with screens that were translated in an earlier round: written
 * for a language whose emails still wait, it would come out as English with a translated line here and there. So
 * until the emails' own frame ("Hi {name},") is translated into a language, everything written to a person of that
 * language is English, whole. One round of translating fills the frame and the emails together.
 * (The two sign-in emails of part 1 are translated already and ask `languageOfAccount`, not this.)
 */
export function writtenIn(language: Language): boolean {
  return language === ENGLISH || words(language, "email-frame").hi !== EMAIL_FRAME.hi;
}
