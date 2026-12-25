import { viewerLanguage } from "@/lib/language";
import { sellerLine } from "@/lib/profiles/profiles";
import { words } from "@/words/areas";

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
 * Said in the reader's language (plans/171, part 4, piece 4b2): "Full details" and the line itself are the request
 * box's own sentences (the area "booking"). The fold asks for the reader's language by itself, so the page that
 * draws it (a member's booking page) hands it nothing new.
 */
export async function SellerLine({ hostId, name }: { hostId: string; name: string }) {
  const language = await viewerLanguage();
  const book = words(language, "booking");
  const line = await sellerLine(hostId, name, { book, language });
  if (!line) return null;
  return (
    <details data-seller-fold>
      <summary className="cursor-pointer py-3 underline underline-offset-2">{book.fullDetails}</summary>
      <p className="text-sm opacity-70" data-seller-kind>
        {line}
      </p>
    </details>
  );
}
