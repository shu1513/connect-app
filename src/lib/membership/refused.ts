/**
 * A membership's refusal for its reader, where its sentence names a length of time
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4b; the rule of the brief: a thing inside a
 * sentence follows that sentence's language).
 *
 * A refusal is thrown deep inside a database step, where nobody knows who reads. So a length in it is made twice,
 * as for a host's hours (src/lib/booking/hours-refused.ts). Where it is thrown (`lengthFor`, ./rules.ts), the blank
 * gets the English words, which make the refusal's message as it always read, and the minutes are kept beside
 * them. Where it is caught, the page or the door that knows its reader hands the refusal to `membershipRefusedFor`,
 * which writes the length again in the reader's language, and then says it as every refusal is said
 * (`refusalSaid`, `refuseWith`).
 *
 * For the server only: it asks for the areas' sentences in a language.
 */
import { sentenceLanguage } from "@/lib/home/day-names";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { type LENGTH_WORDS, lengthSaid } from "@/lib/home/length-words";
import { Refusal } from "@/lib/home/refusal";
import { blanksOf, type Values } from "@/lib/home/say";
import { sentencesOf } from "@/lib/home/translated";
import { words } from "@/words/areas";
import { MEMBERSHIP_REFUSALS, type MembershipRefusals } from "./refusal-words";

/**
 * The same refusal, with every length in its blanks written in the reader's language. Any other refusal, and every
 * refusal for an English reader, is handed back as it came. While the sentence still waits for its translation it
 * is said in English, and so is what stands in its blanks.
 *
 * `said`: the areas "membership-refusals" and "lengths" in the reader's language; left out, they are asked for (a
 * test hands in its own).
 */
export function membershipRefusedFor(error: Refusal, language: Language, said?: { refusals: MembershipRefusals; lengths: typeof LENGTH_WORDS }): Refusal {
  if (language === ENGLISH) return error;
  // The blanks that hold a length: the ones whose minutes were kept beside them.
  const lengthBlanks = blanksOf(error.sentence).filter((blank) => typeof error.values[`${blank}Minutes`] === "number");
  if (lengthBlanks.length === 0) return error;
  const name = sentencesOf(MEMBERSHIP_REFUSALS).find((one) => one.english === error.sentence)?.name;
  if (!name) return error;
  const theirs = sentencesOf(said?.refusals ?? words(language, "membership-refusals")).find((one) => one.name === name)?.english ?? error.sentence;
  const into = sentenceLanguage(theirs, error.sentence, language);
  if (into === ENGLISH) return error;
  const lengths = said?.lengths ?? words(language, "lengths");
  const again: Values = {};
  for (const blank of lengthBlanks) again[blank] = lengthSaid(lengths, error.values[`${blank}Minutes`] as number, into);
  return new Refusal(error.sentence, { ...error.values, ...again });
}
