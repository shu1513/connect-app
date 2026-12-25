/**
 * What stands between two sentences that follow one another in one line, as the reader's language writes it.
 * `row` is the sentence "{before} {next}" of the area "call-now" (./call-now-words.ts): a language that sets
 * no space between sentences writes it "{before}{next}".
 *
 * One writer for every screen that joins two sentences so (the box of a call now, the page after a call, the
 * thank-you box, a try for a photo): plans/171, part 3. In this folder, importing nothing.
 */
export function gapIn(row: string): string {
  const from = row.indexOf("{before}");
  const to = row.indexOf("{next}");
  return from >= 0 && to > from ? row.slice(from + "{before}".length, to) : " ";
}
