/**
 * The sentences of a member's own pages as one reader gets them
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4b2): the areas "membership" and
 * "member-terms" in the reader's language, with the area "lengths" for member time and the six sentences
 * that stand in other areas, handed to `memberSaid` (./member-words.ts), which picks and fills.
 *
 * A file of its own, so that ./member-words.ts stays free of the list of areas: that list reads the disk, and the
 * old English object is read by files that must not.
 */
import type { Language } from "@/lib/home/languages";
import { words } from "@/words/areas";
import { memberSaid, type MemberSaid, type MemberSet } from "./member-words";

/** The sentences `memberSaid` picks from, in `language`. */
export function memberSetIn(language: Language): MemberSet {
  const app = words(language, "app");
  const call = words(language, "call");
  return { words: words(language, "membership"), terms: words(language, "member-terms"), reasons: words(language, "membership-reasons"), fourteen: words(language, "fourteen-days-terms"), lengths: words(language, "lengths"), notNow: app.notNow, memberships: app.memberships, notYet: words(language, "host-profile").notYet, checkAgain: call.payCheckAgain, cardNotHeld: call.payNotHeld, wentWrong: call.wentWrong };
}

/** Every sentence of a member's own pages for a reader of `language`. `currency`: the money of the membership they are about (plans/182, part 7); US dollars without. */
export const memberSaidIn = (language: Language, currency?: string): MemberSaid => memberSaid(memberSetIn(language), language, currency);
