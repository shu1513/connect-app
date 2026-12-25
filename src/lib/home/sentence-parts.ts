/**
 * A sentence with stressed words and exact moments in it, handed to a page or a screen in parts
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2a).
 *
 * The sentence is written whole, with marks: "<b>You are not charged now.</b> The price of {price} is held
 * on your card until <start></start>." A translator moves the marks to where they belong in their
 * language. This cuts it into the parts the website's and the apps' `Sentence` have always drawn: plain
 * words, `{ bold }`, and `{ time }` for a moment the reader's own device writes in its own time zone. A mark
 * that names no moment and is not "b" is shown as its plain words.
 *
 * The marks are cut FIRST and the blanks are filled after, part by part: a person's name that holds "<b>"
 * or "<start></start>" stays the letters it is. So a counted thing ("{n, plural, …}") must stand whole
 * inside one part, never around a mark.
 *
 * In this folder, importing only from it, because the phone app reads it too.
 */
import { partsOf, sayPart, type Values } from "./say";

/** One part of a sentence: plain words, words to stress, or an exact moment (ISO) for the device to write. */
export type SentencePart = string | { bold: string } | { time: string };

/**
 * `sentence`: as it stands in its words object, blanks and all. `values`: what stands in its blanks.
 * `moments`: for each mark that stands for a moment, the moment (ISO).
 */
export function sentenceParts(sentence: string, values: Values, moments: Readonly<Record<string, string>>, language: string): SentencePart[] {
  const filled = (text: string) => sayPart(text, values, language, sentence);
  return signsJoined(
    partsOf(sentence).flatMap((part): SentencePart[] => {
      if (typeof part === "string") return part === "" ? [] : [filled(part)];
      if (Object.hasOwn(moments, part.mark)) return [{ time: moments[part.mark] }];
      if (part.text === "") return [];
      return part.mark === "b" ? [{ bold: filled(part.text) }] : [filled(part.text)];
    }),
  );
}

const SIGNS_ONLY = /^[\u2066-\u2069]+$/;
const words = (part: SentencePart | undefined): part is string | { bold: string } => part !== undefined && (typeof part === "string" || "bold" in part);
const joined = (part: string | { bold: string }, before: string, after: string): SentencePart => (typeof part === "string" ? `${before}${part}${after}` : { bold: `${before}${part.bold}${after}` });

/**
 * A sentence that waits in English on a screen written from the right stands between two unseen signs
 * (`fromTheLeft`). Where it begins or ends with a mark, a sign is left over as a part of its own: an empty box in a
 * row of boxes, and a first part that is no longer the stressed words. It goes into the words beside it. (Beside a
 * moment it stays as it is: the device writes that part.)
 */
function signsJoined(parts: SentencePart[]): SentencePart[] {
  const out = [...parts];
  if (typeof out[0] === "string" && SIGNS_ONLY.test(out[0]) && words(out[1])) out.splice(0, 2, joined(out[1], out[0], ""));
  const last = out.at(-1);
  const before = out.at(-2);
  if (typeof last === "string" && SIGNS_ONLY.test(last) && words(before)) out.splice(-2, 2, joined(before, "", last));
  return out;
}
