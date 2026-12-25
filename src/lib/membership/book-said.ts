/**
 * The sentences of a member's booking as one reader gets them
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4c): the areas "member-book",
 * "member-book-terms" and "member-book-refusals" in the reader's language, with what every booking refuses with
 * and the one point the request box says too, handed to `memberBookSaid` (./book-words.ts), which picks and fills.
 *
 * A file of its own, so that ./book-words.ts stays free of the list of areas: that list reads the disk.
 *
 * For the server only.
 */
import type { Language } from "@/lib/home/languages";
import { words } from "@/words/areas";
import { memberBookSaid, type MemberBookSaid, type MemberBookSet } from "./book-words";

/** The sentences `memberBookSaid` picks from, in `language`. */
export function memberBookSetIn(language: Language): MemberBookSet {
  return { page: words(language, "member-book"), terms: words(language, "member-book-terms"), refusals: words(language, "member-book-refusals"), booking: words(language, "booking-refusals"), hostToo: words(language, "booking").points.hostTooKept };
}

/** Every sentence of a member's booking for a reader of `language`. */
export const memberBookSaidIn = (language: Language): MemberBookSaid => memberBookSaid(memberBookSetIn(language), language);
