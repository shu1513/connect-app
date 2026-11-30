/**
 * An amount of money as Connect writes it everywhere (plans/61-walk-findings.md): a dollar sign,
 * the dollars with a mark at every thousand, and two places of cents. 1333 is "$13.33", 6871651
 * is "$68,716.51", and -500 is "-$5.00".
 *
 * It lives in this folder because the phone app's bundler reads only three folders of the
 * website (mobile/metro.config.js), and this is one of them: the home page's calendar, which the
 * app reads as it is, writes an amount with it. Everything else on the website reads it through
 * `moneyText` in src/lib/format.ts. Plain, with nothing of the server in it, and it imports
 * nothing.
 */
export function moneyText(cents: number): string {
  const abs = Math.abs(Math.round(cents));
  const dollars = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${cents < 0 ? "-" : ""}$${dollars}.${String(abs % 100).padStart(2, "0")}`;
}
