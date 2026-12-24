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
import { blanksOf, formsOf, partsOf } from "./say";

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

/** Every plural of a sentence: the blank it counts, and its forms as written. Plurals inside a form are found too. */
export function pluralsOf(sentence: string): Array<{ name: string; forms: Record<string, string> | null }> {
  const found: Array<{ name: string; forms: Record<string, string> | null }> = [];
  const read = (text: string) => {
    let at = 0;
    for (;;) {
      const open = text.indexOf("{", at);
      if (open === -1) return;
      let depth = 0;
      let close = -1;
      for (let i = open; i < text.length; i++) {
        if (text[i] === "{") depth++;
        else if (text[i] === "}" && --depth === 0) {
          close = i;
          break;
        }
      }
      if (close === -1) return;
      const inside = text.slice(open + 1, close);
      const comma = inside.indexOf(",");
      const second = comma === -1 ? -1 : inside.indexOf(",", comma + 1);
      if (second !== -1 && inside.slice(comma + 1, second).trim().startsWith("plural")) {
        const forms = formsOf(inside.slice(second + 1));
        found.push({ name: inside.slice(0, comma).trim(), forms });
        for (const form of Object.values(forms ?? {})) read(form);
      }
      at = close + 1;
    }
  };
  read(sentence);
  return found;
}

const sorted = (list: readonly string[]) => [...list].sort();
const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && sorted(a).every((one, place) => one === sorted(b)[place]);
const marksOf = (sentence: string) => partsOf(sentence).flatMap((part) => (typeof part === "string" ? [] : [part.mark]));
const count = (text: string, sign: string) => text.split(sign).length - 1;

/**
 * What is wrong with a translation of `english` into `language`, in plain words; an empty list
 * when it is sound. Sound means: the same blanks, the same marks, braces that close, and each
 * plural written with the forms the language has.
 */
export function faultsOf(language: Language, english: string, translation: string): string[] {
  const faults: string[] = [];
  if (translation.trim() === "" && english.trim() !== "") faults.push("the translation is empty");
  if (count(translation, "{") !== count(translation, "}")) faults.push("a brace does not close");
  if (!same(blanksOf(english), blanksOf(translation))) faults.push(`the blanks differ: English has {${sorted(blanksOf(english)).join("}, {")}}, the translation has {${sorted(blanksOf(translation)).join("}, {")}}`);
  if (!same(marksOf(english), marksOf(translation))) faults.push(`the marks differ: English has <${sorted(marksOf(english)).join(">, <")}>, the translation has <${sorted(marksOf(translation)).join(">, <")}>`);
  if (translation.includes("plural:")) faults.push('"plural:" with a language is never written by hand');
  const theirs = pluralsOf(translation);
  if (!same(pluralsOf(english).map((one) => one.name), theirs.map((one) => one.name))) faults.push("a number that chooses a form in English must choose one in the translation too, and no other");
  const needed = formsNeeded(language);
  const known = new Intl.PluralRules(language).resolvedOptions().pluralCategories;
  for (const plural of theirs) {
    if (!plural.forms) {
      faults.push(`the forms for {${plural.name}} cannot be read`);
      continue;
    }
    const written = Object.keys(plural.forms);
    if (!written.includes("other")) faults.push(`the forms for {${plural.name}} lack "other"`);
    for (const form of needed) if (!written.includes(form)) faults.push(`the forms for {${plural.name}} lack "${form}", which ${language} has`);
    for (const form of written) if (!/^=\d+$/.test(form) && !known.includes(form as Intl.LDMLPluralRule)) faults.push(`the forms for {${plural.name}} have "${form}", which ${language} does not have`);
  }
  return faults;
}

/** The same for an English sentence as it stands in the code: braces that close, and each plural with "one" and "other". */
export function faultsOfEnglish(english: string): string[] {
  const faults: string[] = [];
  if (count(english, "{") !== count(english, "}")) faults.push("a brace does not close");
  if (english.includes("plural:")) faults.push('"plural:" with a language is never written by hand');
  for (const plural of pluralsOf(english)) {
    const written = Object.keys(plural.forms ?? {});
    if (!written.includes("one") || !written.includes("other")) faults.push(`the forms for {${plural.name}} need "one" and "other"`);
  }
  return faults;
}
