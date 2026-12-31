/**
 * The sentences a host reads about her membership as one reader gets them
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4d): the areas "host-membership" and
 * "host-membership-terms" in the reader's language, with the area "lengths" for member time and the eleven
 * sentences that stand in other areas, handed to `hostSaid` (./host-words.ts), which picks and fills.
 *
 * A file of its own, so that ./host-words.ts stays free of the list of areas: that list reads the disk, and the
 * old English object is read by files that must not.
 *
 * For the server only.
 */
import type { Language } from "@/lib/home/languages";
import type { Refusal } from "@/lib/home/refusal";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";
import { hostSaid, type HostSaid, type HostSet } from "./host-words";
import { membershipRefusedFor } from "./refused";
import { refusalOf, type Why } from "./rules";

/** The sentences `hostSaid` picks from, in `language`. */
export function hostSetIn(language: Language): HostSet {
  const refusals = words(language, "membership-refusals");
  return {
    words: words(language, "host-membership"),
    terms: words(language, "host-membership-terms"),
    refusals: { callsFree: refusals.callsFree, payoutsNotReady: refusals.payoutsNotReady },
    lengths: words(language, "lengths"),
    fewer: words(language, "fewer-hours"),
    paused: words(language, "membership").standing.paused,
    notYet: words(language, "host-profile").notYet,
    nowSaved: words(language, "notify").nowSaved,
    close: words(language, "home-calendar").close,
    save: words(language, "account").save,
    wentWrong: words(language, "call").wentWrong,
    notNow: words(language, "app").notNow,
    invite: words(language, "invite").button,
  };
}

/** Every sentence a host reads about her membership, for a reader of `language`. `currency`: the money of her price (plans/182, part 7); US dollars without. */
export const hostSaidIn = (language: Language, currency?: string): HostSaid => hostSaid(hostSetIn(language), language, currency);

/**
 * What a host's membership step was refused with, as this reader is told it: a length of time in it is written
 * again in the reader's language first (`membershipRefusedFor`), then the refusal is said from the sentence it
 * carries. For a page; the phone apps' door hands the same refusal to `refuseWith`.
 */
export const hostRefusalSaid = (error: Refusal, language: Language): string => refusalSaid(membershipRefusedFor(error, language), language);

/** The same for a reason a calculation handed back without throwing it (./rules.ts, `Why`): why a change cannot be saved. */
export const hostWhySaid = (why: Why, language: Language): string => hostRefusalSaid(refusalOf(why), language);
