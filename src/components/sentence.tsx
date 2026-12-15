import { LocalTime } from "@/components/local-time";
import type { Part } from "@/lib/booking/book-words";

/** A sentence given in parts (book-words.ts): stressed words in bold, a moment in the browser's own time zone. */
export function Sentence({ parts }: { parts: Part[] }) {
  return (
    <>
      {parts.map((part, index) =>
        typeof part === "string" ? part : "bold" in part ? <strong key={index}>{part.bold}</strong> : <LocalTime key={index} iso={part.time} />,
      )}
    </>
  );
}
