/**
 * An amount of money as Connect writes it everywhere (plans/61-walk-findings.md): a dollar sign,
 * the dollars with a mark at every thousand, and two places of cents. 1333 is "$13.33", 6871651
 * is "$68,716.51", and -500 is "-$5.00".
 *
 * An amount in another money says whose it is (plans/182-a-hosts-own-currency.md, part 1): 8000
 * Australian cents are "A$80.00". A US dollar amount is written exactly as it always was, so
 * whoever names no money gets US dollars.
 *
 * It lives in this folder because the phone app's bundler reads only three folders of the
 * website (mobile/metro.config.js), and this is one of them: the home page's calendar, which the
 * app reads as it is, writes an amount with it. Everything else on the website reads it through
 * `moneyText` in src/lib/format.ts. Plain, with nothing of the server in it, and it imports
 * nothing. It asks the device nothing either: a browser, a phone and the server write the same
 * amount the same way.
 */

/**
 * The mark an amount is written with, by Stripe's three small letters for the money: as an American page writes
 * it, so that a dollar that is not a US dollar says whose it is. A money that is not here is written with its
 * three capital letters and a space ("SGD 25.10", "CHF 14.02").
 */
const MARKS = new Map([["usd", "$"], ["aud", "A$"], ["nzd", "NZ$"], ["hkd", "HK$"], ["cad", "CA$"], ["gbp", "£"], ["eur", "€"], ["jpy", "¥"]]);

/**
 * The moneys Stripe counts in whole units, with nothing smaller (docs.stripe.com/currencies, "Zero-decimal
 * currencies", read on 27 December 2026): the yen and fourteen others. Not the Ugandan shilling, which stands on
 * that list but which Stripe still counts in hundredths ("Special cases" on the same page), and not the forint or
 * the Icelandic króna, which it counts in hundredths too. A device's own writing of money would get those wrong,
 * which is one reason this file asks the device nothing.
 */
const WHOLE_UNITS = new Set(["bif", "clp", "djf", "gnf", "jpy", "kmf", "krw", "mga", "pyg", "rwf", "vnd", "vuv", "xaf", "xof", "xpf"]);

/** How many places a money has after its point: two for most, none for the yen. Stripe counts in the same smallest unit. */
export function placesOf(currency: string): number {
  return WHOLE_UNITS.has(currency.toLowerCase()) ? 0 : 2;
}

/**
 * A money's name in English words, for the label of a field on the staff's pages, which are English alone: "US
 * dollars", "Australian dollars". A money with no name here is its code, "SGD".
 */
export function moneyNameOf(currency: string): string {
  const code = currency.toLowerCase();
  return MONEY_NAMES.get(code) ?? code.toUpperCase();
}

/**
 * The moneys a price can be in, as an English sentence names an amount of them (plans/189): "in euros", "in Swedish
 * kronor". Also what a field says an amount is typed in.
 */
const MONEY_NAMES = new Map([
  ["usd", "US dollars"], ["aud", "Australian dollars"], ["eur", "euros"], ["gbp", "British pounds"], ["cad", "Canadian dollars"], ["chf", "Swiss francs"],
  ["czk", "Czech koruna"], ["dkk", "Danish kroner"], ["huf", "Hungarian forint"], ["nok", "Norwegian kroner"], ["pln", "Polish zloty"], ["ron", "Romanian lei"],
  ["sek", "Swedish kronor"], ["hkd", "Hong Kong dollars"], ["jpy", "Japanese yen"], ["nzd", "New Zealand dollars"], ["sgd", "Singapore dollars"],
]);

/**
 * The same for a sentence in another language: the device's own name for the money, as it names an amount of it
 * ("Euro", "couronnes suédoises"); the English name where the device knows none.
 */
export function moneyNameIn(currency: string, language: string): string {
  if (language === "en") return moneyNameOf(currency);
  try {
    const name = new Intl.NumberFormat(language, { style: "currency", currency: currency.toUpperCase(), currencyDisplay: "name" }).formatToParts(2).find((part) => part.type === "currency")?.value;
    return name ?? moneyNameOf(currency);
  } catch {
    return moneyNameOf(currency);
  }
}

/**
 * The mark an amount of this money begins with, as `moneyText` writes it: "$", "A$", "£"; a money with no mark of
 * its own is its code, "SGD". It stands inside a field where an amount is typed, before the number.
 */
export function moneyMark(currency: string = "usd"): string {
  const code = currency.toLowerCase();
  return MARKS.get(code) ?? code.toUpperCase();
}

/**
 * An amount, given in the smallest unit of its money (cents; whole yen), as it is written: "$13.33", "A$80.00",
 * "¥2,744", "SGD 25.10". Without a money it is US dollars.
 */
export function moneyText(cents: number, currency: string = "usd"): string {
  const code = currency.toLowerCase();
  const places = placesOf(code);
  const unit = 10 ** places;
  const abs = Math.abs(Math.round(cents));
  const whole = String(Math.floor(abs / unit)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const number = places === 0 ? whole : `${whole}.${String(abs % unit).padStart(places, "0")}`;
  return `${cents < 0 ? "-" : ""}${MARKS.get(code) ?? `${code.toUpperCase()} `}${number}`;
}

/**
 * The rough "about" figure beside a price in another money (plans/182-a-hosts-own-currency.md, part 13): a whole
 * amount, given in whole units and written without cents, that always says whose money it is: "US$52", "A$77",
 * "£41", "¥8,098", "SGD 68". US dollars are written "US$" here, unlike `moneyText`, because the figure stands
 * beside a price in another money, where a plain "$" would not say whose dollars they are.
 */
export function roughMoneyText(whole: number, currency: string): string {
  const code = currency.toLowerCase();
  const digits = String(Math.abs(Math.round(whole))).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${whole < 0 ? "-" : ""}${code === "usd" ? "US$" : (MARKS.get(code) ?? `${code.toUpperCase()} `)}${digits}`;
}

/** The amounts of one money added up: cents in the smallest unit of `currency`. */
export type MoneySum = { currency: string; cents: number };

/**
 * Amounts added up in each money by itself, never across two (plans/182-a-hosts-own-currency.md, rule 4; part 12).
 * Nearly everyone has one money and gets one sum. With two: the money named in `first` (the money of the host's
 * price today) stands first, the others after it by their letters, so that the same person reads the same order
 * everywhere. A money whose amounts come to nothing is left out. An amount that names no money is US dollars.
 */
export function sumByMoney(items: readonly { cents: number; currency?: string | null }[], first?: string | null): MoneySum[] {
  const sums = new Map<string, number>();
  for (const { cents, currency } of items) {
    const code = (currency ?? "usd").toLowerCase();
    sums.set(code, (sums.get(code) ?? 0) + cents);
  }
  const lead = first?.toLowerCase();
  return [...sums]
    .filter(([, cents]) => cents !== 0)
    .map(([currency, cents]) => ({ currency, cents }))
    .sort((a, b) => (a.currency === lead ? -1 : b.currency === lead ? 1 : a.currency < b.currency ? -1 : 1));
}

/**
 * Such sums as one piece of text, for the place where one amount always stood: "$120.00", and for someone with
 * two moneys "A$76.78 + $29.36". With no sum at all: nothing, written in `emptyIn` ("$0.00").
 */
export function moneysText(sums: readonly MoneySum[], emptyIn: string = "usd"): string {
  return sums.length === 0 ? moneyText(0, emptyIn) : sums.map((one) => moneyText(one.cents, one.currency)).join(" + ");
}
