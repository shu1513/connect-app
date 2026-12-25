import { LocalTime } from "@/components/local-time";
import type { Values } from "@/lib/home/say";
import { sentenceParts } from "@/lib/home/sentence-parts";

/**
 * A sentence with one moment in it, "Choose by <when></when>." (plans/171-the-app-in-your-language/03-a-hosts-way.md,
 * piece 3p): the words in the reader's language, and the moment written by the reader's own browser in its own time
 * zone, wherever the language puts it. With `minutes` the moment is a call's time with its end ("Dec 15, 1:55 PM –
 * 2:25 PM PST").
 *
 * `sentence`: as it stands in its words object, blanks and all. `values`: what stands in its blanks.
 */
export function TimedSentence({ sentence, values = {}, at, minutes, language }: { sentence: string; values?: Values; at: Date | string; minutes?: number; language: string }) {
  const when = typeof at === "string" ? at : at.toISOString();
  return <>{sentenceParts(sentence, values, { when }, language).map((part, index) => (typeof part === "string" ? part : "time" in part ? <LocalTime key={index} iso={part.time} minutes={minutes} /> : part.bold))}</>;
}
