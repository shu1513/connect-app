/**
 * "Ready to collect: $94.80" cut around its amount, so that a page can draw the amount alone in green (the founder,
 * 1 January 2027: the number a host can collect stands out, as a member's minutes and a request's amount do).
 *
 * The sentence stays the one the earnings box says, in whatever language it is said: the amount is found in it as
 * it was written into it. With no amount given, or one the sentence does not hold, nothing is cut and nothing is
 * green.
 *
 * In this folder, importing nothing, because the phone app reads it too.
 */
export function amountCut(words: string, amount: string | null | undefined): { before: string; amount: string; after: string } | null {
  if (!amount) return null;
  const at = words.indexOf(amount);
  return at < 0 ? null : { before: words.slice(0, at), amount, after: words.slice(at + amount.length) };
}

/** The green of an amount a host can collect, on the website: the green of a member's minutes on a customer's home page. */
export const READY_GREEN = "#166534";
