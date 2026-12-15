import Link from "next/link";
import { HostPhoto } from "@/components/host-photo";
import { Rating } from "@/components/rating";
import { warm } from "@/components/warm-ui";
import { formatMoney } from "@/lib/payments/access";
import { hostHeading } from "@/lib/profiles/host-page-words";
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
  // The account proven first is the card's heading and leads to her Connect page; the typed name sits below it (plans/62-stand-in-hosts.md, decision 28).
  const heading = hostHeading(host.displayName, host.socials[0]);
  const languages = short ? [] : languageNames(host.languages);
  return (
    <li className={`${warm.card} text-sm`} {...(short ? { "data-explore-host": host.handle } : { "data-found-host": host.handle })}>
      <div className="flex items-center gap-3">
        <HostPhoto photoId={host.photoId} name={host.displayName} small />
        {/* A long account name breaks onto a second line. (The search page has this from its page's style; the front page has not.) */}
        <p className="min-w-0 text-lg font-bold [overflow-wrap:anywhere]">
          <Link href={`/h/${host.handle}`} className="inline-flex min-h-11 items-center underline decoration-[#c2410c] underline-offset-4" data-host-heading>
            {heading.main}
          </Link>
          {heading.below && (
            <span className="block text-sm font-normal text-[#57534e]" data-host-typed-name>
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
            <Rating shown={host.rating} /> ·{" "}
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
