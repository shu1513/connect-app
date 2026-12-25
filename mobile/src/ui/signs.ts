import { foldSign, signFor } from "@/lib/direction-rules";
import { useDirection } from "@/lib/language";

/**
 * The drawn signs that point along the reading, as the language in effect is read (plans/171, part 6, rule 3;
 * lib/direction-rules.ts): "‹" in front of "Back", "›" at the end of a row that opens something, and the small
 * triangle in front of a part that folds. In Arabic each points the other way and stands at its line's start,
 * which is on the right. A sign written inside a sentence of a word list is not one of these.
 */
export function useSigns(): { back: string; opens: string; fold: (open: boolean) => string } {
  const direction = useDirection();
  return { back: signFor("‹", direction), opens: signFor("›", direction), fold: (open) => foldSign(open, direction) };
}
