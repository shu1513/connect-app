/**
 * What "My earnings" says, in a reader's language (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece
 * 3i): the reader's words handed to the functions that fill them (./earnings-lines.ts).
 *
 * For the server only: it reads the translation files.
 */
import type { Language } from "@/lib/home/languages";
import { LIST_WORDS } from "@/lib/home/list-words";
import { words } from "@/words/areas";
import { earningsLines, type EarningsSaid, type EarningsWords } from "./earnings-lines";

/**
 * For the door of the phone apps, which knows the asker's language, and for a page that already asked for the
 * reader's. `web`: the website's own words about money the apps never name, an area of their own; only the
 * website's earnings box reads that area and hands them in, so the door never does.
 */
export function earningsSaidIn(language: Language, web?: EarningsWords["web"]): EarningsSaid {
  return earningsLines({ box: words(language, "earnings"), terms: words(language, "earnings-terms"), lists: words(language, "lists"), listsEnglish: LIST_WORDS, fee: words(language, "fee-terms"), web }, language);
}
