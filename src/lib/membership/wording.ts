/**
 * The sentences a person agrees to when they join or resume, and their version. One place: the
 * page shows them from here and `join.ts` records the version, so the two can never differ.
 * Change a sentence, change the version.
 *
 * The sentences themselves are the area "membership-terms" (./terms-words.ts; plans/171-the-app-in-your-language/
 * 04-everything-else.md, piece 4b). Here they are filled with one host's numbers and said in a reader's language:
 * English when no language is handed in, word for word as before. What is RECORDED with a joining is the version
 * below and nothing else (`cardWordingVersion`, ./join.ts): no step and no email is built from these sentences,
 * so nothing that is written down can ever be in another language than English. A translation changes no version.
 *
 * For the server only: it reads the areas (src/words/areas.ts).
 */
import { moneyText } from "@/lib/format";
import { sentenceLanguage } from "@/lib/home/day-names";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { say } from "@/lib/home/say";
import { words } from "@/words/areas";
import { hostInside } from "./member-sentences";
import { MEMBERSHIP_TERMS } from "./terms-words";

export const MEMBERSHIP_WORDING_VERSION = "2026-12-30";

/**
 * What the person agrees to, with this host's numbers in it, in the reader's language (English when none is given).
 * `currency`: the money of the amount, which is her offer's (plans/182-a-hosts-own-currency.md, part 7); US dollars
 * when it is not said.
 */
export function agreementSentences(input: { hostName: string; monthlyCents: number; currency?: string }, language: Language = ENGLISH): string[] {
  const { hostName, monthlyCents } = input;
  const said = words(language, "membership-terms").sentences;
  // A host with no name to show is handed over as her stand-in in the reader's language ("your host"): inside a
  // sentence that still waits for its translation it is the English one.
  const standIn = words(language, "membership").yourHost;
  const host = (at: number) => hostInside(hostName, standIn, sentenceLanguage(said[at], MEMBERSHIP_TERMS.sentences[at], language));
  return [say(said[0], { monthly: moneyText(monthlyCents, input.currency) }, language), said[1], said[2], said[3], say(said[4], { host: host(4) }, language), said[5]];
}

/** The box the person ticks, in the reader's language (English when none is given). */
export function agreementBox(hostName: string, language: Language = ENGLISH): string {
  const box = words(language, "membership-terms").box;
  return say(box, { host: hostInside(hostName, words(language, "membership").yourHost, sentenceLanguage(box, MEMBERSHIP_TERMS.box, language)) }, language);
}
