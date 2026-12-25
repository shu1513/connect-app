/**
 * A refusal a person can understand, that knows which sentence it is
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, rule 3).
 *
 * The server refuses deep inside a database step ("This time is no longer open."), where nobody
 * knows who reads. So the refusal does not say itself in a language. It carries the English
 * sentence as it is written in its words object, and the values of its blanks; its message is
 * that sentence filled in, in English, for logs and for every check that reads English. The page
 * or the phone apps' door that catches it says the same sentence in the reader's language
 * (`refusalSaid` in src/words/said.ts).
 *
 * Code that must know WHICH refusal it caught compares `sentence` with the words object's entry,
 * never the message's text.
 *
 * A refusal made from a text that is in no words object yet is shown as it is, in English: its
 * `sentence` is then its own message.
 *
 * In this folder, importing only from it, because the phone app reads it too.
 */
import { say, type BlanksOf, type HasBlanks, type Values } from "./say";

export class Refusal<T extends string = string> extends Error {
  /** The English sentence, with its blanks, as written in its words object. */
  readonly sentence: string;
  /** What stands in the blanks. */
  readonly values: Values;

  constructor(sentence: T, ...values: HasBlanks<T> extends true ? [values: BlanksOf<T>] : [values?: Values]) {
    const given = values[0];
    // Without values the text is the message as it stands: a text made before this class knew of
    // sentences may hold a name with a brace in it, and is not read as a sentence with blanks.
    super(given ? say(sentence as string, given, "en") : sentence);
    this.sentence = sentence;
    this.values = given ?? {};
  }
}

/** Whether what was caught is this refusal: the same sentence of a words object. */
export function isRefusal(error: unknown, sentence: string): boolean {
  return error instanceof Refusal && error.sentence === sentence;
}
