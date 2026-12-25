/**
 * What changing a country, a move to another one and "Getting paid" say, in a reader's language
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3h): the areas, and their filled sentences
 * (./country-lines.ts).
 *
 * For the server only: it reads the translation files, and for a page the reader's language.
 */
import type { Language } from "@/lib/home/languages";
import type { Refusal } from "@/lib/home/refusal";
import { viewerLanguage } from "@/lib/language";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";
import { countryLines, type CountrySaid } from "./country-lines";

/** For the door of the phone apps, which knows the asker's language, and for a step that already asked for the reader's. */
export function countrySaidIn(language: Language): CountrySaid & { paid: ReturnType<typeof words<"payouts">> } {
  const paid = words(language, "payouts");
  return { ...countryLines(words(language, "country"), words(language, "country-terms"), words(language, "country-refusals"), paid, words(language, "lists"), language), paid };
}

/** For a page or a form's step of the website: in the language of whoever reads it. */
export async function countrySaid(): Promise<ReturnType<typeof countrySaidIn>> {
  return countrySaidIn(await viewerLanguage());
}

/**
 * A refusal of a host's steps said in the reader's language. One whose blank is a country gets that country's
 * name in the language of its sentence; every other is said as `refusalSaid` says it.
 */
export function countryRefusalSaid(error: Refusal, language: Language): string {
  return countrySaidIn(language).refused(error) ?? refusalSaid(error, language);
}
