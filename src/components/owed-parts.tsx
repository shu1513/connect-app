import { LocalTime } from "@/components/local-time";
import type { OwedPart } from "@/lib/disputes/said-parts";
import { whenSaid } from "@/lib/disputes/when-said";

/**
 * A sentence about a bank dispute or about money a host owes back, as the shared functions hand it
 * over (src/lib/disputes/said-parts.ts): plain words, an amount to stress, and exact moments.
 *
 * With a `reader` (the page of one bank dispute, the page of one take-back), each moment is
 * written out for the time zone saved on the reader's account, in the words the emails use: those
 * pages name a call's time that way, and one page has one zone
 * (plans/58-one-time-zone-on-a-screen.md). It is written in the language of its sentence, which the
 * part names (plans/171, piece 4h). Without a reader (the Hosting page) the browser writes it in
 * its own time, like every other time there, and in the language of its sentence too: a sentence
 * that still waits for its translation keeps an English date on a page of another language.
 */
export function OwedParts({ parts, reader }: { parts: readonly OwedPart[]; reader?: { timeZone: string | null } }) {
  return (
    <>
      {parts.map((part, index) =>
        typeof part === "string" ? (
          part
        ) : "bold" in part ? (
          <span key={index} className="font-medium">
            {part.bold}
          </span>
        ) : reader ? (
          whenSaid(reader, part.day, part.written)
        ) : (
          <LocalTime key={index} iso={part.day.toISOString()} written={part.written} />
        ),
      )}
    </>
  );
}
