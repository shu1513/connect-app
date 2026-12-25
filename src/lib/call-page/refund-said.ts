/**
 * The words of a refund in one reader's language, as the plain functions of ./refund-words.ts and of
 * src/lib/quality-member/words.ts take them (plans/171-the-app-in-your-language/04-everything-else.md, piece 4f):
 * the areas "refund", "refund-terms" and "refund-refusals", and the few words they read from where those already
 * stand (how a list is joined, whole minutes, "the host" and "the customer", "Test my connection").
 *
 * A file of its own because it reads the translation files from the disk (src/words/areas.ts), which the plain
 * files never do: those say English when they are handed nothing (`ENGLISH_REFUND`, src/lib/refunds/said.ts).
 *
 * For the server only.
 */
import type { Language } from "@/lib/home/languages";
import type { RefundSaid } from "@/lib/refunds/said";
import { words } from "@/words/areas";
import { standIns } from "@/words/stand-ins";

export function refundSaid(language: Language): RefundSaid {
  const who = standIns(language);
  return {
    refund: words(language, "refund"),
    terms: words(language, "refund-terms"),
    refusals: words(language, "refund-refusals"),
    lists: words(language, "lists"),
    lengths: words(language, "lengths"),
    theHost: who.host.the,
    theCustomer: who.customer.the,
    testConnection: words(language, "hosting").testConnection,
    language,
  };
}
