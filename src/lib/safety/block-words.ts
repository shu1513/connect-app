/**
 * Blocking someone: the functions that pick and fill its sentences, kept in one place so that the website and
 * the phone app say the same (plans/45-phone-apps/07-a-hosts-requests.md). They are said to a host about a
 * customer and to a customer about a host alike, so none of them says who asks whom for a call
 * (plans/61-walk-findings.md).
 *
 * The sentences themselves are written in three words objects (plans/171-the-app-in-your-language/04-everything-else.md,
 * piece 4g): `BLOCKING_WORDS`, `BLOCK_TERMS` and `BLOCK_REFUSALS` (./block-sentences.ts; the areas "block",
 * "block-terms" and "block-refusals"). A function here is handed them in the reader's language (`BlockSaid`;
 * `blockSaidIn` in ./said.ts reads them for a language). `ENGLISH_BLOCK` is the same in English, and `BLOCK_WORDS`
 * is English in the form the code had before: for logs, the check scripts and the tests.
 *
 * The question that names a contribution is the website's alone: ./block-web.ts, which no file of the phone
 * apps' door reads.
 */
import { APP_WORDS } from "@/lib/home/app-words";
import { ENDED_WORDS } from "@/lib/home/ended-words";
import { HOST_WORDS } from "@/lib/home/host-words";
import type { Language } from "@/lib/home/languages";
import { nameIn, type NameIn } from "@/lib/home/person-words";
import { say } from "@/lib/home/say";
import { SIGN_IN_WORDS } from "@/lib/home/sign-in-words";
import { BLOCKING_WORDS, BLOCK_TERMS, type BlockingWords, type BlockTerms } from "./block-sentences";

/**
 * The words these functions say, in one reader's language: the areas "block" and "block-terms", and the four
 * sentences other areas hold already ("Block {name}", the area "host-page"; "Not now", the area "app"; "No", the
 * area "ended"; "Something went wrong. Please try again.", the area "sign-in").
 */
export type BlockSaid = { own: BlockingWords; terms: BlockTerms; shared: { label: string; notNow: string; no: string; wrong: string }; language: string };

/** The same in English. */
export const ENGLISH_BLOCK: BlockSaid = { own: BLOCKING_WORDS, terms: BLOCK_TERMS, shared: { label: HOST_WORDS.block, notNow: APP_WORDS.notNow, no: ENDED_WORDS.no, wrong: SIGN_IN_WORDS.wentWrong }, language: "en" };

/**
 * The other person as a sentence names them: inside a sentence, and where the name begins one. For a name that
 * can be shown the two are the same; where a stand-in is said in its place ("this customer"), the one for the
 * start of a sentence is its own ("This customer"), because a capital letter is not made the same way in every
 * language.
 */
export type Named = { name: NameIn; first: NameIn };

/** A person whose name can be shown: the same wherever it stands. */
export const byName = (name: NameIn): Named => ({ name, first: name });

/**
 * A sentence with the other person in it. A name is what it is; a stand-in ("this customer") is handed over as a
 * function of the language (`NameIn`, src/lib/home/person-words.ts) and is said in the language of THIS sentence:
 * English while the sentence still waits for its translation, so nobody reads a sentence half in one language.
 * `sentence`: as the reader gets it; `english`: the same entry as it is written in the code.
 */
export function withName(said: { language: string }, sentence: string, english: string, who: { name?: NameIn; first?: NameIn }, more: Record<string, number> = {}): string {
  const one = (name: NameIn) => nameIn(name, sentence, english, said.language as Language);
  return say(sentence, { ...more, ...(who.name === undefined ? {} : { name: one(who.name) }), ...(who.first === undefined ? {} : { first: one(who.first) }) }, said.language);
}

/** "Block Sam": the button. With no name to show: "Block this person". */
export function blockLabelSaid(said: BlockSaid, name: NameIn | null): string {
  return name ? withName(said, said.shared.label, HOST_WORDS.block, { name }) : said.own.labelNobody;
}

/** "Block Sam?": over the box that asks before it blocks. With no name to show: "Block this person?". */
export function blockTitleSaid(said: BlockSaid, name: NameIn | null): string {
  return name ? withName(said, said.own.title, BLOCKING_WORDS.title, { name }) : said.own.titleNobody;
}

/** "Block Sam again", and the same as the question over its box: "Block Sam again?". */
export function blockAgainSaid(said: BlockSaid, name: NameIn, asked = false): string {
  return asked ? withName(said, said.own.blockAgainTitle, BLOCKING_WORDS.blockAgainTitle, { name }) : withName(said, said.own.blockAgain, BLOCKING_WORDS.blockAgain, { name });
}

/** "You have blocked Sam." */
export function blockedSaid(said: BlockSaid, name: NameIn): string {
  return withName(said, said.own.blocked, BLOCKING_WORDS.blocked, { name });
}

/** "Report or block Sam": on the phone app's page of a call that is over. */
export function reportOrBlockSaid(said: BlockSaid, name: NameIn): string {
  return withName(said, said.own.reportOrBlock, BLOCKING_WORDS.reportOrBlock, { name });
}

/**
 * What stands between the reader and the other person at this moment, which a block would end
 * (`blockFactsBetween`, ./block-facts.ts). `charged`: one of the booked calls is the reader's own and past its
 * free time, so his block costs what cancelling it costs (plans/143-a-block-follows-the-cancelling-rule.md).
 */
export type BlockFacts = { calls: boolean; charged: boolean; theirMembership: boolean; myMembership: boolean };

/** Nothing stands between them. */
export const NOTHING_BETWEEN: BlockFacts = { calls: false, charged: false, theirMembership: false, myMembership: false };

/**
 * What blocking ends between the two, said before it is done, and only what is true for these two
 * (plans/203-after-a-bad-call.md, part D): who can no longer reach whom, then a sentence for booked calls, for a
 * call that is charged, for a membership, and last that the other person is not told. This is the phone apps'
 * question; it never names a contribution (the website's is `blockWhatWebSaid`, ./block-web.ts, which hands its
 * own sentences over as `more`). `other`: who is being blocked. A host does not ask a customer for calls, so a
 * customer who blocks a host is told it the other way round.
 */
export function blockWhatSaid(said: BlockSaid, who: Named, other: "host" | "customer", facts: BlockFacts, more: readonly string[] = []): string {
  const one = (entry: keyof typeof BLOCK_TERMS.what) => withName(said, said.terms.what[entry], BLOCK_TERMS.what[entry], who);
  return [
    one(other),
    ...(facts.calls ? [one("calls")] : []),
    ...(facts.calls && facts.charged ? [one("charged")] : []),
    ...(facts.theirMembership ? [one("theirMembership")] : []),
    ...(facts.myMembership ? [one("myMembership")] : []),
    ...more,
    one("notTold"),
  ].join(" ");
}

/** Under "Block [name] again": what blocking again does. For a customer the try can cost what the first block would have. */
export function blockAgainWhatSaid(said: BlockSaid, who: Named, other: "host" | "customer"): string {
  const entry = other === "host" ? "againHost" : "again";
  return withName(said, said.terms[entry], BLOCK_TERMS[entry], who);
}

/**
 * What is said after a block, from what it did: one place, so that every page and screen says the same. Two whole
 * sentences where calls of the blocker's own were past their free time: the second says what they cost.
 */
export function blockAfterSaid(said: BlockSaid, did: { callsNotCancelled: number; callsChargedLate: number }): string {
  const first = did.callsNotCancelled > 0 ? say(said.own.notCancelled, { calls: did.callsNotCancelled }, said.language) : said.own.done;
  return did.callsChargedLate > 0 ? `${first} ${say(said.terms.chargedLate, { calls: did.callsChargedLate }, said.language)}` : first;
}

/**
 * A host declines a "Call now" request and blocks its customer in one go: the question before it. `where`: the
 * phone apps have no account page to undo a block on, so their question does not name one.
 */
export function declineAndBlockSureSaid(said: BlockSaid, name: NameIn, where: "web" | "app"): string {
  const entry = where === "app" ? "sureInApp" : "sure";
  return withName(said, said.own.now[entry], BLOCKING_WORDS.now[entry], { name });
}

/**
 * In English, in the form the code had before plans/171, piece 4g: a text, or a function that fills one. For
 * logs, the check scripts and the tests; a screen reads the areas in its reader's language (`blockSaidIn`).
 * Never listed as an area: it holds functions.
 */
export const BLOCK_WORDS = {
  label: (name: string) => blockLabelSaid(ENGLISH_BLOCK, name),
  /** Over the website's box that asks before it blocks (plans/143). */
  title: (name: string) => blockTitleSaid(ENGLISH_BLOCK, name),
  /**
   * The phone app asks once more before it blocks. Only where the other person cannot be named (a request whose
   * details are withheld): everywhere else the question is the full sentence, `blockWhatSaid`. The words object
   * holds it whole, as the one sentence it is said as: "This person and you will have no more calls …".
   */
  sure: BLOCK_TERMS.sureNobody,
  yes: BLOCKING_WORDS.yes,
  no: APP_WORDS.notNow,
  done: BLOCKING_WORDS.done,
  notCancelled: (calls: number) => say(BLOCKING_WORDS.notCancelled, { calls }, "en"),
  /** What is said after a block, from what it did (`blockAfterSaid`). */
  after: (did: { callsNotCancelled: number; callsChargedLate: number }) => blockAfterSaid(ENGLISH_BLOCK, did),
  wrong: SIGN_IN_WORDS.wentWrong,
} as const;
