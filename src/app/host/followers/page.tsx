import type { Metadata } from "next";
import Link from "next/link";
import { AboutCustomer } from "@/components/about-customer";
import { CustomerAccounts } from "@/components/customer-accounts";
import { HostPhoto } from "@/components/host-photo";
import { Rating } from "@/components/rating";
import { ENGLISH } from "@/lib/home/languages";
import { SMALL_WORDS } from "@/lib/home/small-words";
import { SitePage } from "@/components/site-page";
import { warm } from "@/components/warm-ui";
import { dayInZone } from "@/lib/booking/calendar";
import { WAITING_WORDS } from "@/lib/booking/waiting-words";
import { followerCountOf, followersOf, followersPageAsked } from "@/lib/follows/followers";
import { FOLLOWERS_WORDS } from "@/lib/people/people-words";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: FOLLOWERS_WORDS.title };

// Who follows changes at any moment, and a block or a pause must show at once: always built fresh.
export const dynamic = "force-dynamic";

/**
 * A host's followers (plans/98-your-followers.md): how many, and a card for each, the newest
 * first. The card is "the profile": Connect has no profile page for a customer.
 *
 * Whose followers are read is the signed-in person's own, and nobody else's: nothing in the
 * address chooses a host. Someone nobody follows (a person who is no host, too) reads "Nobody
 * follows you yet." Reading the page writes nothing.
 */
export default async function HostFollowersPage(props: PageProps<"/host/followers">) {
  const user = await requireUser("/host/followers");
  const page = followersPageAsked((await props.searchParams).page);
  const now = new Date();
  const [followers, { cards, older }] = await Promise.all([followerCountOf(user.id), followersOf(user.id, page, now)]);
  const link = "inline-flex min-h-11 items-center underline underline-offset-2";
  // Only the day goes to the browser, never the moment: the day in her own time zone, written here on the server.
  const day = (moment: Date) => dayInZone(user.timeZone ?? "UTC", moment);

  return (
    <SitePage className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6 sm:py-12">
      <p className="text-sm">
        <Link href="/" className={link}>
          {FOLLOWERS_WORDS.toHome}
        </Link>
      </p>
      <h1 className={`${warm.title} mt-4`}>{FOLLOWERS_WORDS.title}</h1>
      {followers > 0 && (
        <p className="mt-1 text-lg font-bold" data-follower-count={followers}>
          {FOLLOWERS_WORDS.count(followers)}
        </p>
      )}

      {cards.length === 0 ? (
        // An empty later page (the last follower of it left meanwhile) says nothing untrue: the way back is under it.
        page === 1 && (
          <p className="mt-6 text-sm" data-no-followers>
            {FOLLOWERS_WORDS.none}
          </p>
        )
      ) : (
        <ul className="mt-6 space-y-3">
          {cards.map((card, at) => {
            const name = card.name ?? FOLLOWERS_WORDS.nameless;
            return (
              // A follower's account id is never put on the page, so the key is the page, the place, the name and the day.
              // When someone else comes to stand at a place (another page, a new follower), the card is drawn afresh,
              // and a note that was open there is closed again.
              <li key={`${page}:${at}:${name}:${day(card.since)}`} className={`${warm.card} text-sm`} data-follower>
                <div className="flex items-start gap-3">
                  <HostPhoto photoId={card.photoId} name={name} small />
                  <div className="min-w-0 flex-1">
                    <p className="text-base font-bold break-words">{name}</p>
                    <CustomerAccounts accounts={card.accounts} />
                    <p className="opacity-80">
                      {FOLLOWERS_WORDS.since} {day(card.since)}
                    </p>
                    {/* Their own host page, while it is open to everyone (part 3 of the plan). */}
                    {card.hostPage && (
                      <p className="mt-1" data-follower-host>
                        {FOLLOWERS_WORDS.alsoHost}{" "}
                        <Link href={`/h/${card.hostPage.handle}`} className={link}>
                          {card.hostPage.name}
                        </Link>
                      </p>
                    )}
                    {card.asked && (
                      <div data-follower-asked>
                        <p className="mt-1">
                          {card.asked.calls > 0 && card.asked.lastCallAt ? (
                            `${FOLLOWERS_WORDS.calls(card.asked.calls)} ${day(card.asked.lastCallAt)}`
                          ) : (
                            FOLLOWERS_WORDS.askedOnly
                          )}
                        </p>
                        <p className="mt-1 text-[#57534e]">
                          {/* plans/171, part 2: this screen is moved by a later piece. */}
                          <Rating shown={card.asked.rating} newText={WAITING_WORDS.newCustomer} words={SMALL_WORDS} language={ENGLISH} />
                          {card.asked.idConfirmed && <span className="text-green-700"> · {WAITING_WORDS.idConfirmed}</span>}
                          {card.asked.member && <span> · {FOLLOWERS_WORDS.member}</span>}
                        </p>
                        {card.asked.note !== null && <AboutCustomer name={card.name ?? FOLLOWERS_WORDS.namelessInWords} text={card.asked.note} folded />}
                      </div>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {(page > 1 || older) && (
        <p className="mt-6 flex flex-wrap gap-x-6 text-sm">
          {page > 1 && (
            <Link href={page === 2 ? "/host/followers" : `/host/followers?page=${page - 1}`} className={link}>
              {FOLLOWERS_WORDS.newer}
            </Link>
          )}
          {older && (
            <Link href={`/host/followers?page=${page + 1}`} className={link}>
              {FOLLOWERS_WORDS.older}
            </Link>
          )}
        </p>
      )}
    </SitePage>
  );
}
