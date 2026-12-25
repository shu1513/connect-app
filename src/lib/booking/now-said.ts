/**
 * The words of "Call now" in one reader's language, as the functions in ./now-words.ts take them
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2j): the box's own sentences and the card
 * terms of a call now.
 *
 * A file of its own because it reads the translation files from the disk (src/words/areas.ts), which
 * ./now-words.ts never does: that one is plain (the browser reads it too), and says English when it is handed
 * nothing.
 *
 * For the server only.
 */
import type { Language } from "@/lib/home/languages";
import { Refusal } from "@/lib/home/refusal";
import { say, type Values } from "@/lib/home/say";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";
import { NOW_REFUSALS, NOW_REFUSAL_VALUES } from "./now-refusal-words";
import { endedInBox, type NowSaid } from "./now-words";

export function nowSaid(language: Language): NowSaid {
  return { now: words(language, "call-now"), terms: words(language, "now-card-terms"), language };
}

/**
 * A request for a call now that ended at its card keeps its reason in English. Where that reason is one of the
 * sentences a call now refuses with (the host switched off while the card was typed, say), this is that refusal
 * again, with its numbers; null for any other reason.
 */
export function storedNowRefusal(reason: string | null): Refusal | null {
  const stored = (reason ?? "").trim();
  if (!stored) return null;
  for (const [name, sentence] of Object.entries(NOW_REFUSALS)) {
    const values: Values = (NOW_REFUSAL_VALUES as Record<string, Values>)[name] ?? {};
    if (say(sentence as string, values, "en") === stored) return new Refusal(sentence as string, values);
  }
  return null;
}

/**
 * How a request that ended at its card is said in the box, in the reader's language: what a call now refused
 * with is said as that refusal; the prepaid card has its own short sentence; any other reason is shown as it was
 * stored, in English (`endedInBox`).
 */
export function endedInBoxFor(reason: string | null, language: Language): string {
  const refused = storedNowRefusal(reason);
  return refused ? refusalSaid(refused, language) : endedInBox(reason, nowSaid(language));
}
