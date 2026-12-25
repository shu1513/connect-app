/**
 * Member time on the shared screens in one reader's language
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4c): the areas "member-time",
 * "member-time-terms" and "member-receipt", with what a member's booking says, "Pay now" and the area "lengths", as the
 * screens' own word files take them (`MemberTimeSaid`, ./time-words.ts).
 *
 * A file of its own, so that ./time-words.ts stays free of the list of areas: that list reads the disk.
 *
 * For the server only.
 */
import type { Language } from "@/lib/home/languages";
import { words } from "@/words/areas";
import { memberBookSetIn } from "./book-said";
import type { MemberTimeSaid } from "./time-words";

export function memberTimeSaid(language: Language): MemberTimeSaid {
  return { words: words(language, "member-time"), terms: words(language, "member-time-terms"), receipt: words(language, "member-receipt"), book: memberBookSetIn(language), payNow: words(language, "membership").payNowButton, lengths: words(language, "lengths"), language };
}
