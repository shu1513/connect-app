/**
 * Member time on the screens it shares with everything else, as one reader gets it
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4c): the sentences of ./time-sentences.ts in
 * that reader's language, with what a member's booking says (./book-words.ts) and the area "lengths" for member
 * time inside a sentence, and the few small functions every such screen needs.
 *
 * The screens' own word files (a request's, a call's, the receipt's, a host page's) are handed this as
 * `MemberTimeSaid`, and say English when they are handed none (`ENGLISH_MEMBER_TIME`): `memberTimeSaid` in
 * ./time-said.ts reads it for a language.
 *
 * Plain words and plain logic: nothing here reads anything.
 */
import { sentenceLanguage } from "@/lib/home/day-names";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { LENGTH_WORDS, lengthSaid } from "@/lib/home/length-words";
import { say } from "@/lib/home/say";
import { ENGLISH_MEMBER_BOOK, type MemberBookSet } from "./book-words";
import { MEMBERSHIP_WORDS } from "./member-sentences";
import { MEMBER_RECEIPT_WORDS, MEMBER_TIME_TERMS, MEMBER_TIME_WORDS, type MemberReceiptWords, type MemberTimeTerms, type MemberTimeWords } from "./time-sentences";

/** The sentences about member time in one reader's language. `language`: theirs, for the plural forms. */
export type MemberTimeSaid = { words: MemberTimeWords; terms: MemberTimeTerms; receipt: MemberReceiptWords; /** What a member's booking says: for the reason a booking that was not made keeps. */ book: MemberBookSet; /** "Pay now", which stands once, in the area "membership". */ payNow: string; lengths: typeof LENGTH_WORDS; language: Language };

/** The same in English: for the founder's own view, for logs and checks, and for a screen that hands no language. */
export const ENGLISH_MEMBER_TIME: MemberTimeSaid = { words: MEMBER_TIME_WORDS, terms: MEMBER_TIME_TERMS, receipt: MEMBER_RECEIPT_WORDS, book: ENGLISH_MEMBER_BOOK, payNow: MEMBERSHIP_WORDS.payNowButton, lengths: LENGTH_WORDS, language: ENGLISH };

/**
 * Member time INSIDE a sentence: "45 minutes", "2 hours 30 minutes". Written in that sentence's language: English
 * while the sentence still waits for its translation, so that nobody reads a sentence that is half one language and
 * half another. `sentence`: as the reader gets it; `english`: the same entry as written in the code.
 */
export function memberTimeIn(said: MemberTimeSaid, minutes: number, sentence: string, english: string): string {
  const written = sentenceLanguage(sentence, english, said.language);
  return written === ENGLISH ? lengthSaid(LENGTH_WORDS, minutes, ENGLISH) : lengthSaid(said.lengths, minutes, written);
}

/** Two whole sentences, one after the other. */
export const twoSaid = (said: MemberTimeSaid, first: string, second: string): string => say(said.words.two, { first, second }, said.language);

/**
 * Where an amount of a member's call went, by the name its sentences have in every list of the receipt: back into
 * the membership as time, to the card, to the person another way or closed with nothing paid (a pay-back the
 * founder closed by hand, plans/127-paid-by-hand.md), or on its way to the card. `line`: what the month owes back
 * to the member's card for it, if anything. `you`: the reader is the member ("your card"); anyone else reads "the
 * member's card".
 */
export type Went = keyof MemberReceiptWords["setAsideWent"];
export function wentWhere(line: { status: string; byHand?: string | null } | undefined, you: boolean): Went {
  if (!line) return "asTime";
  if (line.status !== "done") return you ? "beingPaidYou" : "beingPaidMember";
  if (line.byHand === "paid") return you ? "anotherWayYou" : "anotherWayMember";
  if (line.byHand === "not_owed") return "notOwed";
  return you ? "toYourCard" : "toMembersCard";
}
