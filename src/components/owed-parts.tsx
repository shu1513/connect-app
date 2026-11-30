import { LocalTime } from "@/components/local-time";
import { whenFor } from "@/lib/booking/emails";
import type { OwedPart } from "@/lib/disputes/owed-words";

/**
 * A sentence about money a host owes back, as the shared words hand it over
 * (src/lib/disputes/owed-words.ts): plain words, an amount to stress, and exact moments.
 *
 * With a `reader` (the page of one bank dispute, the page of one take-back), each moment is
 * written out for the time zone saved on the reader's account, in the words the emails use: those
 * pages name a call's time that way, and one page has one zone
 * (plans/58-one-time-zone-on-a-screen.md). Without one (the Hosting page) the browser writes it in
 * its own time, like every other time there.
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
          whenFor(reader, part.day)
        ) : (
          <LocalTime key={index} iso={part.day.toISOString()} />
        ),
      )}
    </>
  );
}
