/**
 * The sentences of "My host profile", the cancelling rule and "Who can ask me for a call" that have something put
 * in, filled for one reader (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3d). One place, so that
 * the website's Hosting page and the door for the phone apps fill them alike.
 *
 * Handed the words in the reader's language (the areas "host-profile" and "host-profile-terms"); it reads no
 * language and no translation itself, so a test can hand it a made-up one. Who asks for a page or for the door:
 * ./host-profile-said.ts.
 *
 * No database and no network.
 */
import { APP_NAME } from "@/lib/home/app-name";
import { sentenceLanguage } from "@/lib/home/day-names";
import { HOST_PROFILE_WORDS } from "@/lib/home/host-profile-words";
import type { Language } from "@/lib/home/languages";
import { say } from "@/lib/home/say";
import { moneyNameIn, moneyText } from "@/lib/home/money";
import { MIN_PRICE_PER_15_CENTS, PRICE_CURRENCIES, priceLimitsOf, type PriceCurrency } from "@/lib/payments/pricing";
import { countryNameIn } from "./countries";
import type { HOST_PROFILE_TERMS } from "./host-profile-terms";
import { MAX_LANGUAGES } from "./languages";

/** The lowest price as the form says it: "$1", or "$1.50" when it is not a whole number of dollars. Money is written alike in every language. */
export const lowestPriceSaid = (): string => `$${MIN_PRICE_PER_15_CENTS % 100 === 0 ? MIN_PRICE_PER_15_CENTS / 100 : (MIN_PRICE_PER_15_CENTS / 100).toFixed(2)}`;

/** The same in the money of a price (plans/182): "A$1". */
export const lowestPriceIn = (currency: PriceCurrency): string => (currency === "usd" ? lowestPriceSaid() : moneyText(priceLimitsOf(currency).minPricePer15Cents, currency).replace(/\.00$/, ""));

export function hostProfileLines(said: typeof HOST_PROFILE_WORDS, terms: typeof HOST_PROFILE_TERMS, language: Language) {
  const lowest = lowestPriceSaid();
  /** The price field's label in the money of the price. */
  // (US and Australian dollars keep the sentences they had; every other money is named inside one sentence, in that
  // sentence's language: English while it still waits for its translation.)
  const priceLabelIn = (currency: PriceCurrency): string =>
    currency === "usd" || currency === "aud"
      ? say(currency === "aud" ? said.priceLabelAud : said.priceLabel, { lowest: lowestPriceIn(currency) }, language)
      : say(said.priceLabelOwn, { money: moneyNameIn(currency, sentenceLanguage(said.priceLabelOwn, HOST_PROFILE_WORDS.priceLabelOwn, language)), lowest: lowestPriceIn(currency) }, language);
  return {
    language,
    /** The sentences with nothing to put in, as they are. */
    said,
    terms,
    /** Where a profile stands. For a public page its address follows the sentence. */
    stands: (profile: { status: string; hidden: boolean; unlisted?: boolean }): string =>
      profile.status === "pending" ? said.pending : profile.status === "declined" ? said.declined : profile.status === "suspended" ? said.suspended : profile.hidden ? said.approvedHidden : profile.unlisted ? said.approvedUnlisted : said.approvedPublic,
    /** The three ways her page can stand (plans/188-unlisted-page.md): each with its word and its one line, in this order. */
    visibilityChoices: [
      { value: "public", label: said.visPublic, line: said.visPublicLine },
      { value: "unlisted", label: said.visUnlisted, line: said.visUnlistedLine },
      { value: "hidden", label: said.visHidden, line: said.visHiddenLine },
    ] as const,
    /** How her page stands now, in one line: "My page: Public". */
    visibilityStands: (now: "public" | "unlisted" | "hidden"): string => say(said.visStands, { state: now === "hidden" ? said.visHidden : now === "unlisted" ? said.visUnlisted : said.visPublic }, language),
    /** What choosing one of the three answers with. */
    visibilityNow: (to: "public" | "unlisted" | "hidden"): string => (to === "hidden" ? said.nowHidden : to === "unlisted" ? said.nowUnlisted : said.nowPublic),
    /** What a person on staff typed when a profile was declined or suspended, as they typed it. */
    reason: (reason: string): string => say(said.reason, { reason }, language),
    /** Her own handle, as an address. */
    address: (handle: string): string => say(said.address, { app: APP_NAME, handle }, language),
    /**
     * `country`: its code. Its name stands INSIDE the sentence, so it follows that sentence: English while the sentence
     * still waits for its translation. `fixed`: she can neither change it at once nor start a move.
     */
    basedIn: (country: string, fixed: boolean): string => {
      const key = fixed ? "basedInFixed" : "basedIn";
      return say(said[key], { country: countryNameIn(country, sentenceLanguage(said[key], HOST_PROFILE_WORDS[key], language)) }, language);
    },
    /** The apps' one line about her profile, whole: its country follows the line, like "Based in". */
    summary: (profile: { name: string; handle: string; country: string }): string =>
      say(said.summary, { name: profile.name, app: APP_NAME, handle: profile.handle, country: countryNameIn(profile.country, sentenceLanguage(said.summary, HOST_PROFILE_WORDS.summary, language)) }, language),
    /** Her country's name for the apps, which put it into "Based in: …" themselves: in that sentence's language. */
    basedCountry: (country: string): string => countryNameIn(country, sentenceLanguage(said.basedIn, HOST_PROFILE_WORDS.basedIn, language)),
    about: (max: number): string => say(said.about, { max }, language),
    /** The line the website's list of languages folds behind. */
    languagesChoose: say(said.languagesChoose, { most: MAX_LANGUAGES }, language),
    priceLabel: say(said.priceLabel, { lowest }, language),
    priceLabelIn,
    /** The label for every money a price can be in, for a field that lets her choose. */
    priceLabels: Object.fromEntries(PRICE_CURRENCIES.map((one) => [one, priceLabelIn(one)])) as Record<PriceCurrency, string>,
    /** `amount`: her own top price, as money. */
    topPrice: (amount: string): string => say(said.topPrice, { amount }, language),
    freeNoMore: say(terms.freeNoMore, { lowest }, language),
    /** One choice of the cancelling rule, by its minutes before the start. Every choice but "any time" is a whole number of hours (src/lib/payments/rules.ts; a test holds that). */
    cancelChoice: (minutes: number): string => (minutes === 0 ? terms.cancelAnyTime : say(terms.cancelUntil, { hours: minutes / 60 }, language)),
    /** `free`: her price is zero, from before 19 November 2026. */
    verifiedHint: (free: boolean): string => (free ? said.verifiedHintFree : said.verifiedHint),
  };
}

export type HostProfileSaid = ReturnType<typeof hostProfileLines>;
