/**
 * What makes a translation a sound one (plans/171-the-app-in-your-language.md): the rules the
 * check of the translation files applies, and the tool that writes a round's translations
 * applies before it writes.
 *
 * A translation is judged against THE ENGLISH SENTENCE IT WAS MADE FROM, which is kept beside
 * it, never against today's English: a sentence changed since is not wrong, it is waiting for
 * the next round (the founder, 24 December 2026).
 *
 * In this folder and importing only its neighbours, because the phone app's own check reads it too.
 */
import type { Language } from "./languages";
import { alwaysMarked, alwaysShown, blanksOf, brokenIn, mostMarked, partsOf, pluralsOf } from "./say";
import { sentencesOf, type Translations } from "./translated";

/**
 * The plural forms a translation must write out in a language, besides "other". Each language's
 * own list is the phone's or browser's knowledge (`Intl.PluralRules`); a few forms are left out
 * of what we demand because whole numbers of everyday size never take them: "many" is the form
 * for a million in French, Spanish, Italian and Portuguese, and for a fraction in Czech.
 */
const NEVER_NEEDED: Partial<Record<Language, readonly string[]>> = { fr: ["many"], es: ["many"], it: ["many"], "pt-BR": ["many"], "pt-PT": ["many"], cs: ["many"] };

export function formsNeeded(language: Language): string[] {
  const all = new Intl.PluralRules(language).resolvedOptions().pluralCategories;
  return all.filter((form) => form !== "other" && !(NEVER_NEEDED[language] ?? []).includes(form));
}

const sorted = (list: readonly string[]) => [...list].sort();
const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && sorted(a).every((one, place) => one === sorted(b)[place]);
/** Each mark and each counted blank once: a language with fewer plural forms writes a form's link or inner plural fewer times, one with more forms more often. */
const marksOf = (sentence: string) => [...new Set(partsOf(sentence).flatMap((part) => (typeof part === "string" ? [] : [part.mark])))];
const countedIn = (sentence: string) => [...new Set(pluralsOf(sentence).map((one) => one.name))];

/**
 * What is wrong with a translation of `english` into `language`, in plain words; an empty list
 * when it is sound. Sound means: braces that are blanks or well-made plurals and nothing else, the
 * same blanks, no blank lost for some numbers, the same marks, and each plural written with the
 * forms the language has.
 */
export function faultsOf(language: Language, english: string, translation: string): string[] {
  const faults: string[] = [];
  if (translation.trim() === "" && english.trim() !== "") faults.push("the translation is empty");
  faults.push(...brokenIn(translation));
  if (!same(blanksOf(english), blanksOf(translation))) faults.push(`the blanks differ: English has {${sorted(blanksOf(english)).join("}, {")}}, the translation has {${sorted(blanksOf(translation)).join("}, {")}}`);
  const always = alwaysShown(translation);
  for (const name of alwaysShown(english)) if (blanksOf(translation).includes(name) && !always.includes(name)) faults.push(`{${name}} is always shown in English, and in the translation only for some numbers`);
  if (!same(marksOf(english), marksOf(translation))) faults.push(`the marks differ: English has <${sorted(marksOf(english)).join(">, <")}>, the translation has <${sorted(marksOf(translation)).join(">, <")}>`);
  const marked = alwaysMarked(translation);
  for (const mark of alwaysMarked(english)) if (marksOf(translation).includes(mark) && !marked.includes(mark)) faults.push(`<${mark}> is always shown in English, and in the translation only for some numbers`);
  const [most, theirMost] = [mostMarked(english), mostMarked(translation)];
  for (const mark of Object.keys(theirMost)) if (Object.hasOwn(most, mark) && theirMost[mark] > most[mark]) faults.push(`<${mark}> stands more often in the translation than in English`);
  if (translation.includes("plural:")) faults.push('"plural:" with a language is never written by hand');
  const theirs = pluralsOf(translation);
  if (!same(countedIn(english), countedIn(translation))) faults.push("a number that chooses a form in English must choose one in the translation too, and no other");
  const needed = formsNeeded(language);
  const known = new Intl.PluralRules(language).resolvedOptions().pluralCategories;
  for (const plural of theirs) {
    for (const form of needed) if (!plural.forms.includes(form)) faults.push(`the forms for {${plural.name}} lack "${form}", which ${language} has`);
    for (const form of plural.forms) if (!form.startsWith("=") && !known.includes(form as Intl.LDMLPluralRule)) faults.push(`the forms for {${plural.name}} have "${form}", which ${language} does not have`);
  }
  return faults;
}

/** The same for an English sentence as it stands in the code: braces that are blanks or well-made plurals, and each plural with "one" and "other". */
export function faultsOfEnglish(english: string): string[] {
  const faults = brokenIn(english);
  if (english.includes("plural:")) faults.push('"plural:" with a language is never written by hand');
  for (const plural of pluralsOf(english)) if (!plural.forms.includes("one")) faults.push(`the forms for {${plural.name}} need "one" and "other"`);
  return faults;
}

/**
 * A round's translations for one area, worked into what the area's file held before.
 *
 * `given` holds, for each sentence's name, [the English sentence the translator was handed, the
 * translation]: the same pair the file keeps. The English is part of what is handed in on purpose.
 * If the sentence was changed in the code between handing out and handing in ("24 hours" became
 * "48 hours"), the translation is of the old sentence, and is refused: it must never be filed
 * under the new one, where it would be shown as up to date.
 *
 * `pairs` is the file to write, in the order of the English object: this round's translations, and
 * what the file held before for the sentences this round did not touch (also one whose English has
 * changed since: it goes on waiting, with what it was made from). A sentence that is no longer in
 * the code is left out. Nothing is to be written while `wrong` is not empty.
 */
export function roundInto(language: Language, english: unknown, before: Translations, given: unknown): { wrong: string[]; pairs: Array<[name: string, english: string, translation: string]>; written: number } {
  const wrong: string[] = [];
  const pairs: Array<[string, string, string]> = [];
  const handed = given !== null && typeof given === "object" && !Array.isArray(given) ? (given as Record<string, unknown>) : null;
  if (given !== undefined && !handed) wrong.push("must hold one object: for each sentence's name, [the English sentence, the translation]");
  const sentences = sentencesOf(english);
  const names = new Set(sentences.map((sentence) => sentence.name));
  for (const name of Object.keys(handed ?? {})) if (!names.has(name)) wrong.push(`"${name}": no such sentence in the code`);
  let written = 0;
  for (const sentence of sentences) {
    const pair = handed && Object.hasOwn(handed, sentence.name) ? handed[sentence.name] : undefined;
    if (pair === undefined) {
      const kept = Object.hasOwn(before, sentence.name) ? before[sentence.name] : undefined;
      if (kept) pairs.push([sentence.name, kept[0], kept[1]]);
      continue;
    }
    if (!Array.isArray(pair) || pair.length !== 2 || typeof pair[0] !== "string" || typeof pair[1] !== "string") {
      wrong.push(`"${sentence.name}": must be [the English sentence, the translation]`);
      continue;
    }
    if (pair[0] !== sentence.english) {
      wrong.push(`"${sentence.name}": the English sentence has changed since this was translated; translate today's sentence`);
      continue;
    }
    for (const fault of faultsOf(language, sentence.english, pair[1])) wrong.push(`"${sentence.name}": ${fault}`);
    pairs.push([sentence.name, sentence.english, pair[1]]);
    written++;
  }
  return { wrong, pairs, written };
}
