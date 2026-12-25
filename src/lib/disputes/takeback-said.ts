/**
 * What a host is told about money owed back and taken back, in HER language
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5g): the words of the host who receives the
 * message, handed to the functions that fill them (./takeback-words.ts).
 *
 * `language` is the receiver's (src/lib/receiver-language.ts), never the language of whoever pressed: these
 * messages are written by the always-on helper, or after a press of the founder.
 *
 * For the server only: it reads the translation files. The always-on helper reads it too.
 */
import type { Language } from "@/lib/home/languages";
import { momentWritten } from "@/lib/moment-written";
import { words } from "@/words/areas";
import { DISPUTE_WORDS } from "./page-words";
import { hostTakebackWords, type HostTakebackWords } from "./takeback-words";
import { DISPUTE_WEB_WORDS } from "./web-words";

/**
 * Every message to a host about a take-back, for a receiver of this language.
 *
 * `receiver`: her row, for the time zone saved on her account: a day in a message is written for that zone.
 *
 * A message names a tip and a contribution as the website does (the area "dispute-web"): it is no screen of the
 * phone apps, and no file of the apps' door asks for this.
 */
export function takebackSaidIn(language: Language, receiver: { timeZone: string | null }): HostTakebackWords {
  return hostTakebackWords({
    language,
    words: words(language, "takeback-email"),
    terms: words(language, "takeback-email-terms"),
    owed: words(language, "owed"),
    owedTerms: words(language, "owed-terms"),
    what: { said: words(language, "dispute").what, english: DISPUTE_WORDS.what, web: { said: words(language, "dispute-web").what, english: DISPUTE_WEB_WORDS.what } },
    earnings: words(language, "hosting").app.earnings,
    hosting: words(language, "frame").hosting,
    writeIfWrong: words(language, "dispute-email").host.writeIfWrong,
    when: (moment, written) => momentWritten(receiver, written, moment),
  });
}
