/**
 * A sentence that reaches a page as finished English, said again in the reader's language
 * (plans/171-the-app-in-your-language/01-the-groundwork.md, piece 1b).
 *
 * Some sentences are made far from the page that shows them: a notice that travels in a web address
 * after a step ("Unblocked. You can have calls with each other again."), the name on a button that a
 * shared rule hands to the website and the phone app alike ("Connect Google Calendar"). They arrive as
 * English text. Where such a text is, to the letter, one of the English sentences of the page's own
 * areas, the page says that sentence in the reader's language. Any other text is shown as it came.
 *
 * `fills`: the values a page always puts into a blank, such as the site's name. A sentence with a
 * blank that is not among them, or with a count, is not looked for: it cannot arrive as one fixed text.
 *
 * In this folder, importing only from it, because the phone app reads it too.
 */
import { blanksOf, pluralsOf, say, type Values } from "./say";
import { sentencesOf } from "./translated";

export function saidAgain(areas: ReadonlyArray<readonly [english: unknown, said: unknown]>, fills: Values, language: string): (text: string) => string {
  let known: Map<string, string> | null = null;
  const read = () => {
    const all = new Map<string, string>();
    for (const [english, said] of areas) {
      const theirs = new Map(sentencesOf(said).map((one) => [one.name, one.english]));
      for (const one of sentencesOf(english)) {
        const blanks = blanksOf(one.english);
        if (pluralsOf(one.english).length > 0 || blanks.some((blank) => !Object.hasOwn(fills, blank))) continue;
        const values = Object.fromEntries(blanks.map((blank) => [blank, fills[blank]]));
        const key = say(one.english as string, values, "en");
        // The first area that has a sentence says it: two areas with the same English mean the same thing.
        if (!all.has(key)) all.set(key, say((theirs.get(one.name) ?? one.english) as string, values, language));
      }
    }
    return all;
  };
  return (text) => (known ??= read()).get(text) ?? text;
}
