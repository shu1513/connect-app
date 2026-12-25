/**
 * Several names or things said in a row, in a person's language: "Sam and Priya", "Sam, Priya and Leo"
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3a). Whole sentences with blanks, because the join
 * is not the same everywhere: some languages write a comma before the last "and", some use another word, some
 * none. The four sentences are the four a list is made of in every language's own rules: two things; and for three
 * or more the first with what follows, each one in the middle, and the last two.
 *
 * The phone apps have no list-maker of their own, so this is written out here and not asked of the device.
 *
 * In this folder, importing nothing outside it, because the phone app reads it too.
 */
import { say } from "./say";

export const LIST_WORDS = {
  /** Exactly two: "Sam and Priya". */
  two: "{first} and {second}",
  /** Three or more: the first one, and everything after it. "Sam, Priya and Leo" is "Sam" and "Priya and Leo". */
  start: "{first}, {rest}",
  /** Three or more: one in the middle, and everything after it. */
  middle: "{first}, {rest}",
  /** Three or more: the last two. */
  end: "{first} and {last}",
} as const;
export type ListWords = typeof LIST_WORDS;
/** Four sentences a list is made of: the area "lists", or a screen's own four with the same blanks (a list joined by "or"). */
export type ListSentences = { two: string; start: string; middle: string; end: string };

/**
 * "Sam", "Sam and Priya", "Sam, Priya and Leo", "Sam, Priya, Leo and Ana"; nothing for an empty list. `words` is
 * the area "lists" in the reader's language. A name is put in as the letters it is: a brace or a comma in it
 * changes nothing.
 */
export function listSaid(words: ListSentences, items: readonly string[], language: string): string {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0];
  if (items.length === 2) return say(words.two, { first: items[0], second: items[1] }, language);
  let rest = say(words.end, { first: items[items.length - 2], last: items[items.length - 1] }, language);
  for (let at = items.length - 3; at >= 1; at--) rest = say(words.middle, { first: items[at], rest }, language);
  return say(words.start, { first: items[0], rest }, language);
}

// Two letters set aside for a program's own use: between them stands a thing's place in the list. Only places are put in here, never a name.
const OPEN = "\uE000";
const CLOSE = "\uE001";

/**
 * The same list for a screen that draws each thing itself (a name that is a link, a name in bold): the words
 * between, and each thing's place in the list where it stands. Three names in English give
 * [0, ", ", 1, " and ", 2]. A language may put words before the first or after the last, and those come too.
 */
export function listParts(words: ListSentences, count: number, language: string): Array<string | number> {
  const said = listSaid(words, Array.from({ length: Math.max(0, count) }, (_, place) => `${OPEN}${place}${CLOSE}`), language);
  const parts: Array<string | number> = [];
  for (const piece of said.split(new RegExp(`(${OPEN}\\d+${CLOSE})`))) {
    if (piece === "") continue;
    parts.push(piece.startsWith(OPEN) ? Number(piece.slice(1, -1)) : piece);
  }
  return parts;
}
