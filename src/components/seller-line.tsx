import { BOOK_WORDS } from "@/lib/booking/book-words";
import { sellerLine } from "@/lib/profiles/profiles";

/**
 * Whether a host offers calls as a business or as a private person, by her own statement
 * (plans/46-agreements-live.md, decision 10), on a page where a call with her is asked for. Nothing for a host who
 * has not said.
 *
 * It is on the page before the person says yes, closed under "Full details": nobody has to read it, and it is one
 * press away (the founder, 13 December 2026). It is not left to the Terms alone, because European law asks a
 * marketplace to say it before the buyer is bound, and "not merely in the standard terms and conditions"
 * (Directive 2011/83/EU, Article 6a(1)(b) and (c); Directive (EU) 2019/2161, recital 27).
 *
 * This fold is for the pages that have none of their own. The ordinary booking page has "Full details" already and
 * puts the same line into it.
 *
 * plans/171, part 4: only a member's booking screen draws this fold, moved later. Until then it says English.
 */
export async function SellerLine({ hostId, name }: { hostId: string; name: string }) {
  const line = await sellerLine(hostId, name);
  if (!line) return null;
  return (
    <details data-seller-fold>
      <summary className="cursor-pointer py-3 underline underline-offset-2">{BOOK_WORDS.fullDetails}</summary>
      <p className="text-sm opacity-70" data-seller-kind>
        {line}
      </p>
    </details>
  );
}
