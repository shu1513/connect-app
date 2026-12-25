/**
 * A sentence about a bank dispute or about money owed back, handed over in parts
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4h): what ./page-lines.ts and ./owed-lines.ts
 * are built from.
 *
 * A sentence stands whole in its words object, with marks: "<b>…</b>" for an amount the page stresses,
 * "<when></when>" for a moment, and a named place such as "<what></what>" where another sentence of the same
 * areas is put ("the payment for your call with Sam on …"). The marks are cut first and the blanks are filled
 * after, part by part, so a person's name that holds "<b>" stays the letters it is.
 *
 * A moment is handed over as a moment, never as words, together with the language its sentence is written in:
 * whoever shows it writes it out in that language, so nobody reads "Choose by Dienstag, 1. Dezember".
 *
 * A line made of several sentences (a sentence and what stands in its named place) is written in ONE language:
 * the reader's only when each of them is translated, else English for all of them.
 *
 * Plain functions, nothing of the server in them.
 */
import { sentenceLanguage } from "@/lib/home/day-names";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { partsOf, say, type Values } from "@/lib/home/say";

/** A piece of a sentence: plain words, words to stress (an amount), or an exact moment and the language to write it in. */
export type OwedPart = string | { bold: string } | { day: Date; written: Language };

/** One sentence as the reader's words have it, beside the same sentence of the English words. */
export type Pair = readonly [said: string, english: string];

/** The same sentence of the reader's words and of the English ones. */
export const pairOf = <Words>(hers: Words, english: Words, pick: (words: Words) => string): Pair => [pick(hers), pick(english)];

/**
 * Sentences that make one line together: the language the line is written in, and which of each pair is read
 * for it (0: the reader's words, 1: the English ones). All of them waiting for their translation: the reader's
 * words are the English ones already, and are read, so that a marked test server shows its marks.
 */
export function together(pairs: readonly Pair[], language: Language): { written: Language; at: 0 | 1 } {
  const each = pairs.map(([said, english]) => sentenceLanguage(said, english, language));
  const written = each.every((one) => one === language) ? language : ENGLISH;
  return { written, at: written === language || each.every((one) => one === ENGLISH) ? 0 : 1 };
}

/**
 * A sentence in its parts. `moment`: what stands at "<when></when>". `slots`: for each named place, the parts
 * put there. A mark nothing was handed for is shown as its plain words ("<mail>…</mail>", where no link is drawn).
 */
export function saidParts(sentence: string, values: Values, language: Language, written: Language, moment?: Date | null, slots: Readonly<Record<string, readonly OwedPart[]>> = {}): OwedPart[] {
  const filled = (text: string) => say(text as string, values, language);
  return partsOf(sentence).flatMap((part): OwedPart[] => {
    if (typeof part === "string") return part === "" ? [] : [filled(part)];
    if (part.mark === "when" && moment) return [{ day: moment, written }];
    if (Object.hasOwn(slots, part.mark)) return [...slots[part.mark]];
    if (part.text === "") return [];
    return part.mark === "b" ? [{ bold: filled(part.text) }] : [filled(part.text)];
  });
}

/** One sentence with nothing put into a named place: written in the reader's language once it is translated, in English until then. */
export function oneSaid(pair: Pair, values: Values, language: Language, moment?: Date | null): OwedPart[] {
  return saidParts(pair[0], values, language, sentenceLanguage(pair[0], pair[1], language), moment);
}

/** Whole sentences one after the other, as one line: a space stands between them. */
export function inARow(sentences: ReadonlyArray<readonly OwedPart[]>): OwedPart[] {
  return sentences.flatMap((sentence, place) => (place === 0 ? [...sentence] : [" ", ...sentence]));
}

/** A sentence in parts as one text, for a place that takes no parts. `when` writes a moment out, in the language named with it. */
export function textOf(parts: readonly OwedPart[], when: (moment: Date, written: Language) => string): string {
  return parts.map((part) => (typeof part === "string" ? part : "bold" in part ? part.bold : when(part.day, part.written))).join("");
}

// ---------------------------------------------------------------------------
// What a payment is called
// ---------------------------------------------------------------------------

/**
 * What a dispute or a take-back is about, as the code knows it (./record.ts): a call's card payment (`added`:
 * the payment for time added during the call), a membership's month, or one of the two kinds of money the phone
 * apps never name, which only the website has words for.
 */
export type Thing = { kind: "call"; startsAt: Date; added: boolean } | { kind: "month"; number: number } | { kind: "gift"; tip: boolean; callStartsAt: Date | null; project: string | null };

/** The names a payment has, in the reader's words and in English. `web`: the website's own, handed in by the website only. */
export type WhatNames = {
  said: { call: string; callAdded: string; month: string; payment: string };
  english: { call: string; callAdded: string; month: string; payment: string };
  web?: { said: WebNames; english: WebNames };
};
type WebNames = { tip: string; tipOn: string; contribution: string; contributionTo: string };

/**
 * The name of this payment: its sentence, what stands in its blanks beside the customer's name, and its moment.
 * (Also read by the messages and emails about a dispute, which name the payment in the same words: ./email-lines.ts.)
 */
export function nameOf(thing: Thing | null, names: WhatNames): { pair: Pair; values: Values; moment: Date | null } {
  const from = (pick: (words: WhatNames["said"]) => string): Pair => [pick(names.said), pick(names.english)];
  if (!thing) return { pair: from((words) => words.payment), values: {}, moment: null };
  if (thing.kind === "call") return { pair: from((words) => (thing.added ? words.callAdded : words.call)), values: {}, moment: thing.startsAt };
  if (thing.kind === "month") return { pair: from((words) => words.month), values: { number: thing.number }, moment: null };
  // Money the phone apps never name. Their door hands no words for it, and never asks about such a payment: it would read "a payment".
  const { web } = names;
  if (!web) return { pair: from((words) => words.payment), values: {}, moment: null };
  const own = (pick: (words: WebNames) => string): Pair => [pick(web.said), pick(web.english)];
  if (thing.tip) return thing.callStartsAt ? { pair: own((words) => words.tipOn), values: {}, moment: thing.callStartsAt } : { pair: own((words) => words.tip), values: {}, moment: null };
  return thing.project ? { pair: own((words) => words.contributionTo), values: { project: thing.project }, moment: null } : { pair: own((words) => words.contribution), values: {}, moment: null };
}

/**
 * A sentence that names the customer and, at "<what></what>", the payment: "Tom's bank has opened a dispute over
 * the payment for your call with Tom on …". One line, one language.
 *
 * `customer`: the name, or null where it cannot be said: then `theCustomer` ("the customer", the area "call")
 * stands for it, in the line's language. `what`: the payment as the code knows it; or words that are written
 * already, which only the founder's reading hands in (English, like the rest of what the founder reads).
 */
export function aboutSaid(input: { frame: Pair; values?: Values; customer: string | null; theCustomer: Pair; what: Thing | null | { written: string }; names: WhatNames; language: Language }): OwedPart[] {
  const { frame, customer, theCustomer, what, language } = input;
  const named = what !== null && "written" in what ? null : nameOf(what, input.names);
  const { written, at } = together([frame, ...(named ? [named.pair] : []), ...(customer === null ? [theCustomer] : [])], language);
  const values = { ...input.values, customer: customer ?? theCustomer[at] };
  const whatParts = named ? saidParts(named.pair[at], { ...named.values, customer: values.customer }, language, written, named.moment) : [(what as { written: string }).written];
  return saidParts(frame[at], values, language, written, null, { what: whatParts });
}
