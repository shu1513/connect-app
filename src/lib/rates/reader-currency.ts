/**
 * The money a reader thinks in, from the country he is in (plans/182-a-hosts-own-currency.md, part 13 and
 * decision 13). The rough "about" figure beside a price is written in it.
 *
 * ONE list, by money: every country whose money the European Central Bank's daily file has a rate for, every
 * country that uses the euro, and the United States. A reader in a country that is not here sees US dollars
 * (decision 13): its money has no rate on the list. Countries are written as the network and the time-zone guess
 * write them (src/lib/profiles/country-guess.ts): two capital letters.
 *
 * Nothing in this file asks the database or the network.
 */
const COUNTRIES_OF: Record<string, readonly string[]> = {
  usd: ["US"],
  // The 21 countries of the euro area (Bulgaria since 1 January 2026), the small states and the two countries that
  // use the euro without being in it, and the French and Finnish lands outside Europe's mainland that use it.
  eur: [
    ...["AT", "BE", "BG", "HR", "CY", "EE", "FI", "FR", "DE", "GR", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PT", "SK", "SI", "ES"],
    ...["AD", "MC", "SM", "VA", "ME", "XK"],
    ...["AX", "GF", "GP", "MQ", "YT", "RE", "PM", "BL", "MF"],
  ],
  jpy: ["JP"],
  czk: ["CZ"],
  dkk: ["DK", "FO", "GL"],
  // The pounds of Guernsey, Jersey and the Isle of Man are worth exactly one British pound.
  gbp: ["GB", "GG", "JE", "IM"],
  huf: ["HU"],
  pln: ["PL"],
  ron: ["RO"],
  sek: ["SE"],
  chf: ["CH", "LI"],
  isk: ["IS"],
  nok: ["NO", "SJ"],
  try: ["TR"],
  aud: ["AU", "CX", "CC", "NF", "KI", "NR", "TV"],
  brl: ["BR"],
  cad: ["CA"],
  cny: ["CN"],
  hkd: ["HK"],
  idr: ["ID"],
  ils: ["IL"],
  inr: ["IN"],
  krw: ["KR"],
  mxn: ["MX"],
  myr: ["MY"],
  nzd: ["NZ", "CK", "NU", "TK", "PN"],
  php: ["PH"],
  sgd: ["SG"],
  thb: ["TH"],
  zar: ["ZA"],
};

const MONEY_OF = new Map(Object.entries(COUNTRIES_OF).flatMap(([money, countries]) => countries.map((country) => [country, money] as const)));

/**
 * The reader's money, as three small letters, or null when his country is not known: nothing was given, it is not
 * two capital letters, or it is "XX", which a network writes for "no country found". A known country that is not
 * on the list gives "usd" (decision 13).
 */
export function readerCurrency(country: string | null): string | null {
  if (!country || !/^[A-Z]{2}$/.test(country) || country === "XX") return null;
  return MONEY_OF.get(country) ?? "usd";
}
