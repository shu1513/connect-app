/**
 * The words of the page of one request in one reader's language, as the functions in ./request-words.ts take
 * them (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2i): the request's own sentences, what
 * the server refuses with and why a request ended, the few sentences that are the request box's, and what is
 * said of a member's booking and of member time (part 4, piece 4c).
 *
 * A file of its own because it reads the translation files from the disk (src/words/areas.ts), which
 * ./request-words.ts never does: that one is plain, and says English when it is handed nothing.
 *
 * For the server only.
 */
import type { Language } from "@/lib/home/languages";
import { memberTimeSaid } from "@/lib/membership/time-said";
import { words } from "@/words/areas";
import { nowSaid } from "./now-said";
import type { RequestSaid } from "./request-words";

export function requestSaid(language: Language): RequestSaid {
  return { request: words(language, "request"), refusals: words(language, "request-refusals"), book: words(language, "booking"), now: nowSaid(language), member: memberTimeSaid(language), language };
}
