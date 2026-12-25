import type { Language } from "@/lib/home/languages";
import type { SMALL_WORDS } from "@/lib/home/small-words";
import { averageText, type ShownAverage } from "@/lib/ratings/rules";

/**
 * A person's average, written out: "★ 4.8 from 21 ratings", or "New". Never one particular rating.
 * `words` is the area "small" as the page says it to its reader, and `language` the reader's language.
 */
export function Rating({ shown, newText, words, language }: { shown: ShownAverage | null; newText?: string; words: typeof SMALL_WORDS; language: Language }) {
  if (!shown) return <span className="opacity-70">{newText ?? words.averageNew}</span>;
  return (
    <span>
      <span aria-hidden>★ </span>
      {averageText(words, shown, language)}
    </span>
  );
}
