/**
 * A sentence with stressed words and exact moments in it, handed to a page or a screen in parts
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2a).
 *
 * The sentence is written whole, with marks: "<b>You are not charged now.</b> The price is held
 * on your card until <start></start>." A translator moves the marks to where they belong in
 * their language. This cuts it into the parts the website's and the apps' `Sentence` have always
 * drawn: plain words, `{ bold }`, and `{ time }` for a moment the reader's own device writes in
 * its own time zone. A mark that names no moment and is not "b" is shown as its plain words.
 *
 * In this folder, importing only from it, because the phone app reads it too.
 */
import { partsOf } from "./say";

/** One part of a sentence: plain words, words to stress, or an exact moment (ISO) for the device to write. */
export type SentencePart = string | { bold: string } | { time: string };

/** `moments`: for each mark that stands for a moment, the moment (ISO). */
export function sentenceParts(sentence: string, moments: Readonly<Record<string, string>> = {}): SentencePart[] {
  return partsOf(sentence).flatMap((part): SentencePart[] => {
    if (typeof part === "string") return [part];
    if (Object.hasOwn(moments, part.mark)) return [{ time: moments[part.mark] }];
    if (part.mark === "b") return part.text === "" ? [] : [{ bold: part.text }];
    return part.text === "" ? [] : [part.text];
  });
}
