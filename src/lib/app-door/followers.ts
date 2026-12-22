/**
 * "Your followers", for the phone app (plans/98-your-followers.md, part 2): what the website's
 * page /host/followers shows a host, from the very same two functions
 * (src/lib/follows/followers.ts). Who counts as a follower, what a card may hold and the order are
 * decided there, once for both.
 *
 * The answer is built field by field. A follower is never named by an account id: a row has none,
 * and a page is asked for by its number.
 */
import "server-only";
import { dayInZone } from "@/lib/booking/calendar";
import { WAITING_WORDS } from "@/lib/booking/waiting-words";
import { followerCountOf, followersOf } from "@/lib/follows/followers";
import { FOLLOWERS_WORDS } from "@/lib/people/people-words";
import type { AppFollowers, AppSwitches } from "./types";

/**
 * One page of this person's own followers. `page` is a number the caller has already read from
 * the address (`followersPageAsked`). Every day is written here, in the time zone saved on her
 * account, as on the website: only the day goes out, never the moment.
 *
 * "Your member" is left out while memberships are off for the apps, as in the lines about visits
 * to her page.
 */
export async function followersFor(person: { id: string; timeZone: string | null }, page: number, switches: AppSwitches, now: Date): Promise<AppFollowers> {
  const [followers, { cards, older }] = await Promise.all([followerCountOf(person.id), followersOf(person.id, page, now)]);
  const day = (moment: Date) => dayInZone(person.timeZone ?? "UTC", moment);
  return {
    title: FOLLOWERS_WORDS.title,
    count: followers > 0 ? FOLLOWERS_WORDS.count(followers) : null,
    // Empty since 21 December 2026 (less to read): an app draws no empty sentence. The key stays for apps from before.
    intro: "",
    // An empty later page (its last follower left meanwhile) says nothing untrue: the way back is under it.
    none: cards.length === 0 && page === 1 ? FOLLOWERS_WORDS.none : null,
    people: cards.map((card) => {
      const name = card.name ?? FOLLOWERS_WORDS.nameless;
      return {
        name,
        photoId: card.photoId,
        accounts: card.accounts,
        since: `${FOLLOWERS_WORDS.since} ${day(card.since)}`,
        // Their own host page, while it is open to everyone: the whole line is the link's words.
        hostPage: card.hostPage ? { handle: card.hostPage.handle, label: `${FOLLOWERS_WORDS.alsoHost} ${card.hostPage.name}` } : null,
        asked: card.asked
          ? {
              line: card.asked.calls > 0 && card.asked.lastCallAt ? `${FOLLOWERS_WORDS.calls(card.asked.calls)} ${day(card.asked.lastCallAt)}` : FOLLOWERS_WORDS.askedOnly,
              rating: card.asked.rating ? { average: card.asked.rating.average, count: card.asked.rating.count } : null,
              ratingWords: card.asked.rating ? null : WAITING_WORDS.newCustomer,
              idConfirmed: card.asked.idConfirmed,
              member: card.asked.member && switches.memberships !== "off" ? FOLLOWERS_WORDS.member : null,
              note: card.asked.note !== null ? { title: WAITING_WORDS.noteTitle(card.name ?? FOLLOWERS_WORDS.namelessInWords), hint: WAITING_WORDS.noteHint, text: card.asked.note } : null,
            }
          : null,
      };
    }),
    page,
    newer: page > 1 ? { page: page - 1, label: FOLLOWERS_WORDS.newer } : null,
    older: older ? { page: page + 1, label: FOLLOWERS_WORDS.older } : null,
    labels: { note: FOLLOWERS_WORDS.note, closeNote: FOLLOWERS_WORDS.closeNote },
  };
}
