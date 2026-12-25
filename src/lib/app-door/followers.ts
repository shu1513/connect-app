/**
 * "My followers", for the phone app (plans/98-your-followers.md, part 2): what the website's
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
import { sentenceLanguage } from "@/lib/home/day-names";
import { plainSaid } from "@/lib/home/following-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { callsWithYouSaid, followersSaid, PEOPLE_WORDS, sinceSaid } from "@/lib/home/people-words";
import { notesWithSaid } from "@/lib/home/person-words";
import { say } from "@/lib/home/say";
import { FOLLOWERS_WORDS } from "@/lib/people/people-words";
import { words } from "@/words/areas";
import type { AppFollowers, AppSwitches } from "./types";

/**
 * One page of this person's own followers. `page` is a number the caller has already read from
 * the address (`followersPageAsked`). Every day is written here, in the time zone saved on her
 * account, as on the website: only the day goes out, never the moment.
 *
 * "My member" is left out while memberships are off for the apps, as in the lines about visits
 * to her page.
 *
 * `language`: the asker's (`AppRequest.language`): the screen is said in it (plans/171, part 3, piece 3t: the area
 * "people"). A day inside a sentence is written in that sentence's language, and a follower's name is never
 * translated. "Rating: New", "My member" and the hint of the old note box are piece 3o's and stay English here.
 */
export async function followersFor(person: { id: string; timeZone: string | null }, page: number, switches: AppSwitches, now: Date, language: Language = ENGLISH): Promise<AppFollowers> {
  const said = words(language, "people");
  const [followers, { cards, older }] = await Promise.all([followerCountOf(person.id), followersOf(person.id, page, now)]);
  // (`sentence`, `english`: the sentence the day stands in, as said to her and in English: the day is in its language.)
  const day = (moment: Date, sentence: string, english: string) => dayInZone(person.timeZone ?? "UTC", moment, sentenceLanguage(sentence, english, language));
  return {
    title: said.followersTitle,
    count: followers > 0 ? followersSaid(said, followers, language) : null,
    // Empty since 21 December 2026 (less to read): an app draws no empty sentence. The key stays for apps from before.
    intro: "",
    // An empty later page (its last follower left meanwhile) says nothing untrue: the way back is under it.
    none: cards.length === 0 && page === 1 ? said.noFollowers : null,
    people: cards.map((card) => {
      const name = card.name ?? said.aFollower;
      return {
        name,
        photoId: card.photoId,
        accounts: card.accounts,
        since: sinceSaid(said, day(card.since, said.since, PEOPLE_WORDS.since), language),
        // Their own host page, while it is open to everyone: the whole line is the link's words. (The sentence's mark is taken out before the name goes in.)
        hostPage: card.hostPage ? { handle: card.hostPage.handle, label: say(plainSaid(said.alsoHost), { name: card.hostPage.name }, language) } : null,
        asked: card.asked
          ? {
              line: card.asked.calls > 0 && card.asked.lastCallAt ? callsWithYouSaid(said, card.asked.calls, day(card.asked.lastCallAt, said.callsWithYou, PEOPLE_WORDS.callsWithYou), language) : said.askedOnly,
              rating: card.asked.rating ? { average: card.asked.rating.average, count: card.asked.rating.count } : null,
              // plans/171, part 3: "Rating: New", "My member" and the note's hint are piece 3o's (its area "host-requests"), on a branch this piece does not have.
              ratingWords: card.asked.rating ? null : WAITING_WORDS.newCustomer,
              idConfirmed: card.asked.idConfirmed,
              member: card.asked.member && switches.memberships !== "off" ? FOLLOWERS_WORDS.member : null,
              note: card.asked.note !== null ? { title: notesWithSaid(words(language, "person"), card.name ?? said.thisFollower, language), hint: WAITING_WORDS.noteHint, text: card.asked.note } : null,
            }
          : null,
      };
    }),
    page,
    newer: page > 1 ? { page: page - 1, label: said.newer } : null,
    older: older ? { page: page + 1, label: said.older } : null,
    labels: { note: said.myNotes, closeNote: said.closeNotes },
  };
}
