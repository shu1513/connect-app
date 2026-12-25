/**
 * The words of the request box in one reader's language, as the functions in ./book-words.ts take them
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2g): the box's own sentences, the card
 * terms, and the lengths that stand in some of their blanks.
 *
 * A file of its own because it reads the translation files from the disk (src/words/areas.ts), which
 * ./book-words.ts never does: that one is plain, and says English when it is handed nothing.
 *
 * For the server only.
 */
import type { Language } from "@/lib/home/languages";
import { words } from "@/words/areas";
import type { BookSaid } from "./book-words";

export function bookSaid(language: Language): BookSaid {
  return { book: words(language, "booking"), terms: words(language, "card-terms"), lengths: words(language, "lengths"), language };
}
