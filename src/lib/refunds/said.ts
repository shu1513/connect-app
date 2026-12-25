/**
 * The words of a refund in one reader's language, as the plain functions that pick and fill them take them
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4f): the refund box
 * (src/lib/call-page/refund-words.ts) and the app's own answer (src/lib/quality-member/words.ts).
 *
 * Plain: nothing here reads a translation file. `ENGLISH_REFUND` is what those functions say when they are handed
 * nothing: for the founder's own lines, logs and unit tests. (The emails about a refund are handed the words of
 * the person who receives them: ./email-said.ts.) The server's reader for a language is
 * src/lib/call-page/refund-said.ts.
 */
import { CALL_WORDS } from "@/lib/home/call-words";
import { HOSTING_FRAME_WORDS } from "@/lib/home/hosting-frame-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { LENGTH_WORDS } from "@/lib/home/length-words";
import { LIST_WORDS, type ListSentences } from "@/lib/home/list-words";
import { REFUND_TERMS, REFUND_WORDS, type RefundTerms, type RefundWords } from "@/lib/home/refund-words";
import { REFUND_REFUSALS, type RefundRefusals } from "./refusal-words";

export type RefundSaid = {
  refund: RefundWords;
  terms: RefundTerms;
  refusals: RefundRefusals;
  /** How a list is joined ("a, b and c"): the area "lists". */
  lists: ListSentences;
  /** Whole minutes in words ("5 minutes"): the area "lengths". */
  lengths: typeof LENGTH_WORDS;
  /** In the place of a name that is missing: "the host", "the customer" (the area "call"). */
  theHost: string;
  theCustomer: string;
  /** The name of the page of the connection check, as the Hosting page says it (the area "hosting"). */
  testConnection: string;
  language: Language;
};

export const ENGLISH_REFUND: RefundSaid = {
  refund: REFUND_WORDS,
  terms: REFUND_TERMS,
  refusals: REFUND_REFUSALS,
  lists: LIST_WORDS,
  lengths: LENGTH_WORDS,
  theHost: CALL_WORDS.theHost,
  theCustomer: CALL_WORDS.theCustomer,
  testConnection: HOSTING_FRAME_WORDS.testConnection,
  language: ENGLISH,
};
