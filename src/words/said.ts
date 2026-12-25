/**
 * A refusal that was thrown far from the page that shows it, said in the reader's language
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, rule 3).
 *
 * A `Refusal` (src/lib/home/refusal.ts) carries its English sentence and the values of its blanks. Its
 * sentence is looked for ONLY in the areas made for refusals, whose names end in "-refusals": the same
 * English can mean two things elsewhere ("Sign in" on a heading and on a button are two words in French), and
 * a refusal must never borrow a label's translation. Where two refusal areas hold the same English and say
 * it differently in the reader's language, nobody guesses: it is shown in English (a test keeps that from
 * happening, src/words/said.test.ts). The same when a blank of the sentence has no value.
 *
 * A finished text that is no refusal (a notice in a web address) is said again by the page that knows its
 * own areas: `saidAgain`, src/lib/home/said-again.ts.
 *
 * For the server only, like ./areas.ts.
 */
import { ENGLISH, type Language } from "@/lib/home/languages";
import type { Refusal } from "@/lib/home/refusal";
import { blanksOf, pluralsOf, say } from "@/lib/home/say";
import { sentencesOf } from "@/lib/home/translated";
import { AREAS, words, type Area } from "./areas";

/** The areas that hold what the server refuses with. */
export const refusalAreas = (): Area[] => (Object.keys(AREAS) as Area[]).filter((area) => area.endsWith("-refusals"));

/** How each English sentence of these areas is said in this language: one way, or (said two ways) null. */
export function saidIn(areas: readonly Area[], language: Language): Map<string, string | null> {
  const all = new Map<string, string | null>();
  for (const area of areas) {
    const theirs = new Map(sentencesOf(words(language, area)).map((one) => [one.name, one.english]));
    for (const one of sentencesOf(AREAS[area])) {
      const said = theirs.get(one.name) ?? one.english;
      all.set(one.english, all.has(one.english) && all.get(one.english) !== said ? null : said);
    }
  }
  return all;
}

const kept = new Map<Language, Map<string, string | null>>();

/** A refusal in the reader's language, looked for in `areas` (the refusal areas, unless a test names others). */
export function refusalSaid(error: Refusal, language: Language, areas?: readonly Area[]): string {
  if (language === ENGLISH) return error.message;
  let all = areas ? null : kept.get(language);
  if (!all) {
    all = saidIn(areas ?? refusalAreas(), language);
    // Kept after the first asking, but not while developing, so that a changed file shows at once.
    if (!areas && process.env.NODE_ENV !== "development") kept.set(language, all);
  }
  const theirs = all.get(error.sentence);
  if (!theirs) return error.message;
  // A blank without a value would be shown as "{app}": English, which was made with what there was.
  const needed = [...blanksOf(theirs), ...pluralsOf(theirs).map((one) => one.name)];
  if (needed.some((name) => !Object.hasOwn(error.values, name))) return error.message;
  return say(theirs as string, error.values, language);
}
