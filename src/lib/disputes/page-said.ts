/**
 * What a bank dispute's page and a take-back's page say, in a reader's language
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4h): the reader's words handed to the
 * functions that fill them (./page-lines.ts, ./owed-lines.ts).
 *
 * For the server only: it reads the translation files.
 */
import type { Language } from "@/lib/home/languages";
import { words } from "@/words/areas";
import { owedLines, type OwedLines } from "./owed-lines";
import { disputeLines, whatNamesOf, type DisputeLines, type DisputeTold } from "./page-lines";
import { DISPUTE_WEB_WORDS } from "./web-words";

/** The reader's words about a dispute. `web`: with the website's own names for a payment. */
function toldIn(language: Language, web: boolean): DisputeTold {
  return {
    language,
    words: words(language, "dispute"),
    terms: words(language, "dispute-terms"),
    titles: words(language, "dispute-titles"),
    theCustomer: words(language, "call").theCustomer,
    web: web ? { said: words(language, "dispute-web").what, english: DISPUTE_WEB_WORDS.what } : undefined,
  };
}

/**
 * A bank dispute's sentences for a reader of this language. For the door of the phone apps, which knows the
 * asker's language, and for a page that already asked for the reader's.
 *
 * `web`: the website's own names for a payment the apps never name, an area of their own ("dispute-web"). Only
 * the website's pages ask for them (`true`), so the door never does.
 */
export function disputeSaidIn(language: Language, web = false): DisputeLines {
  return disputeLines(toldIn(language, web));
}

/** The sentences about money owed back, the same way. */
export function owedSaidIn(language: Language, web = false): OwedLines {
  return owedLines({ language, words: words(language, "owed"), terms: words(language, "owed-terms"), what: whatNamesOf(toldIn(language, web)), theCustomer: words(language, "call").theCustomer, typedElsewhere: words(language, "host-profile").reasonElsewhere });
}
