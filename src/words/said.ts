/**
 * A sentence that was made far from the page that shows it, said in the reader's language
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, rule 3).
 *
 * Two kinds arrive as finished English: a refusal thrown deep in the server's code (`Refusal`,
 * src/lib/home/refusal.ts), and a plain text handed along (a notice, a reason). Where the
 * sentence is, to the letter, one of the English sentences of an area, it is said from that
 * area in the reader's language, with the refusal's own values in its blanks. Anything else is
 * shown as it came.
 *
 * Every area is looked in, in the order of `AREAS`; where two areas hold the same English
 * sentence the first says it, since the same English means the same thing.
 *
 * For the server only, like ./areas.ts.
 */
import { ENGLISH, type Language } from "@/lib/home/languages";
import { Refusal } from "@/lib/home/refusal";
import { say, type Values } from "@/lib/home/say";
import { sentencesOf } from "@/lib/home/translated";
import { AREAS, words, type Area } from "./areas";

let places: Map<string, { area: Area; name: string }> | null = null;

function placeOf(sentence: string): { area: Area; name: string } | null {
  if (!places) {
    places = new Map();
    for (const area of Object.keys(AREAS) as Area[]) for (const one of sentencesOf(AREAS[area])) if (!places.has(one.english)) places.set(one.english, { area, name: one.name });
  }
  return places.get(sentence) ?? null;
}

function sentenceIn(sentence: string, language: Language): string | null {
  const place = placeOf(sentence);
  if (!place) return null;
  return sentencesOf(words(language, place.area)).find((one) => one.name === place.name)?.english ?? null;
}

/** What to show for something that was caught: a refusal in the reader's language, any other error's own message. */
export function refusalSaid(error: unknown, language: Language): string {
  if (!(error instanceof Refusal)) return error instanceof Error ? error.message : String(error);
  if (language === ENGLISH) return error.message;
  const theirs = sentenceIn(error.sentence, language);
  return theirs === null ? error.message : say(theirs, error.values as Values, language);
}

/** A finished English text in the reader's language, where it is one of an area's sentences without a blank; else as it came. */
export function textSaid(text: string, language: Language): string {
  if (language === ENGLISH) return text;
  return sentenceIn(text, language) ?? text;
}
