import Link from "next/link";
import { HostPhoto } from "@/components/host-photo";
import { Rating } from "@/components/rating";
import { ENGLISH } from "@/lib/home/languages";
import { SMALL_WORDS } from "@/lib/home/small-words";
import { warm } from "@/components/warm-ui";
import { formatMoney } from "@/lib/payments/access";
import { headingInOneLine, hostHeading } from "@/lib/profiles/host-page-words";
import { languageNames } from "@/lib/profiles/languages";
import type { SearchResult } from "@/lib/profiles/search";

/**
 * A host as a card in a list: the search's results, and "Hosts to explore" on the visitor's front page
 * (plans/75-easier-to-use.md, part 7). One card for both, so they never differ.
 *
 * `short` leaves out her languages, the line of her social accounts and her about text, so six cards stay a short
 * scroll (choice Z). `available`: she is available right now, which only the short list says.
 */
export function HostCard({ host, short = false, available = false }: { host: SearchResult; short?: boolean; available?: boolean }) {
  // Her name is the card's heading and leads to her Connect page; the account she proved first sits below it (the founder, 15 December 2026).
  const heading = hostHeading(host.displayName, host.socials[0]);
  const languages = short ? [] : languageNames(host.languages);
  return (
    <li className={`${warm.card} text-sm`} {...(short ? { "data-explore-host": host.handle } : { "data-found-host": host.handle })}>
      <div className="flex items-center gap-3">
        <HostPhoto photoId={host.photoId} name={host.displayName} small />
        {/* A long name or account name breaks onto a second line. (The search page has this from its page's style; the front page has not.) */}
        <p className="min-w-0 text-lg font-bold [overflow-wrap:anywhere]">
          {/* Read out with her account, so that two hosts who typed the same name are two different links for a screen reader. */}
          <Link href={`/h/${host.handle}`} aria-label={headingInOneLine(heading)} className="inline-flex min-h-11 items-center underline decoration-[#c2410c] underline-offset-4" data-host-heading>
            {heading.main}
          </Link>
          {heading.below && (
            // Pulled up close under her name: the link above is 44 pixels tall to press, which leaves air under its words.
            <span className="-mt-2 block text-sm font-normal text-[#57534e]" data-host-account>
              {heading.below}
            </span>
          )}
        </p>
      </div>
      {available && (
        <p className="mt-1 font-semibold" data-available-now>
          <span aria-hidden className="mr-2 inline-block h-3 w-3 rounded-full bg-green-600" />
          Available now
        </p>
      )}
      <p className="mt-1">
        {/* A host nobody has rated yet has only her price here (the founder, 15 December 2026). */}
        {host.rating && (
          <>
            {/* plans/171, part 2: this screen is moved by a later piece. */}
            <Rating shown={host.rating} words={SMALL_WORDS} language={ENGLISH} /> ·{" "}
          </>
        )}
        {host.pricePer15Cents === 0 ? "Free calls" : `${formatMoney(host.pricePer15Cents)} per 15 minutes`}
      </p>
      {languages.length > 0 && <p className="mt-1">{`Languages: ${languages.join(", ")}`}</p>}
      {!short && host.socials.length > 0 && (
        <p className="mt-3 text-[#57534e]" data-socials>
          {host.socials.map((s) => `${s.label}: @${s.name}`).join(" · ")}
        </p>
      )}
      {!short && host.about && <p className="mt-3 text-[#57534e]">{host.about}</p>}
    </li>
  );
}
