import { LocalTime } from "@/components/local-time";
import type { OwedPart } from "@/lib/disputes/owed-words";

/**
 * A sentence about money a host owes back, as the shared words hand it over
 * (src/lib/disputes/owed-words.ts): plain words, an amount to stress, and exact moments, each
 * moment written in the reader's own time.
 */
export function OwedParts({ parts }: { parts: readonly OwedPart[] }) {
  return (
    <>
      {parts.map((part, index) =>
        typeof part === "string" ? (
          part
        ) : "bold" in part ? (
          <span key={index} className="font-medium">
            {part.bold}
          </span>
        ) : (
          <LocalTime key={index} iso={part.day.toISOString()} />
        ),
      )}
    </>
  );
}
