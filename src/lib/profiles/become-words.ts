/**
 * The words of the public page "Become a host" (plans/108-become-a-host-page.md): what a creator who has never
 * heard of Connect reads before she signs up. Kept apart from the page so that a test can pin them, and so that
 * every amount and rate on the page is worked out from the terms the code charges by and cannot drift from them.
 *
 * `BECOME` holds sentences only (the area "become", plans/171-the-app-in-your-language/03-a-hosts-way.md, piece
 * 3b): each is written whole, with a name in braces where the code puts something in. The functions that pick and
 * fill one stand below it. Only the website reads it. Not in it: "Become a host" itself (the front page's word,
 * ./front-words.ts), "Sign in" (the sign-in page's), and the card a chat app makes from the page's address
 * (`BECOME_CARD`, English for good).
 *
 * No database and no network.
 */
import { moneyText } from "@/lib/format";
import { APP_NAME } from "@/lib/home/app-name";
import type { HOST_CARD_WORDS } from "@/lib/home/host-card-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { sentenceLanguage } from "@/lib/home/day-names";
import { say } from "@/lib/home/say";
import { CONNECT_PART_BPS } from "@/lib/payments/fee-parts";
import { DEFAULT_FEE_TERMS, MIN_PRICE_PER_15_CENTS, PAYOUT_FEE_CENTS } from "@/lib/payments/pricing";
import { HOME_COUNTRY, type HostCountry } from "./countries";

export const BECOME_PATH = "/become-a-host";

/** Where every button leads in the end: the Hosting page. A visitor is carried there through sign-up or sign-in. */
const HOSTING = "/host";
export const BECOME_SIGN_UP = `/signup?next=${encodeURIComponent(HOSTING)}`;
export const BECOME_SIGN_IN = `/login?next=${encodeURIComponent(HOSTING)}`;

/** The made-up call of the page's pictures: Sam books one hour with Maya, whose price is $25.00 for 15 minutes. */
export const BECOME_STORY = { host: "Maya", follower: "Sam", handle: "maya", pricePer15Cents: 2500, minutes: 60 } as const;

/**
 * The card a chat app makes from the page's address, and what a search engine reads of the page. English for good:
 * neither names a language (plans/171-the-app-in-your-language/03-a-hosts-way.md, "What stays English after this
 * part"). Kept out of `BECOME`, so that no round of translating is handed them.
 */
export const BECOME_CARD = {
  title: `Become a host on ${APP_NAME}`,
  line: "Offer private video calls to your followers. Set your price and choose your hours.",
  picture: "Get paid to talk with your followers",
} as const;

/**
 * Who is looking at the page: nobody signed in, a member with no host profile, a host whose profile waits to go
 * live, a host whose page is live, or a host whose profile was declined or suspended ("stopped": only staff can
 * change that, so she is not told to continue a setup).
 */
export type BecomeViewer = "visitor" | "member" | "started" | "live" | "stopped";

export type NetworksOn = { instagram: boolean; tiktok: boolean; youtube: boolean };

/**
 * `{app}`: the app's name. `{networks}`: the networks that can be connected, by their own names ("Instagram, TikTok
 * or YouTube"). `{host}`, `{follower}`: the two made-up people of the page's pictures. An amount of money is
 * written "$1.00" in every language; a percentage is a number the reader's language writes its own way.
 */
export const BECOME = {
  // The founder's (13 December 2026). It began with "Become a host."; the button under it says that.
  heading: "Get paid to talk with your followers.",
  intro: "Your followers want to talk to you. On {app} they book a private video call with you. You set the price and choose when you are free.",

  // The one button, for someone who has a host profile already. Anyone else reads "Become a host", the front page's word.
  goToHosting: "Go to Hosting",
  continueSetup: "Continue host setup",

  how: "How it works",
  steps: [
    // All four are the founder's words (13 December 2026). The builder only put "costs" for "cost" in the first and a full stop at the end of each.
    { title: "Set your available hours and rate.", text: "You choose the hours you want to take a call and how much it costs to talk to you." },
    { title: "Followers request a call with you.", text: "Your follower can request a chat with you. You can choose to accept it or decline it." },
    { title: "Talk with your follower.", text: "A private video call with your computer's browser or your phone." },
    // When the money can come later than 24 hours is said under "When do I get the money?", further down the page.
    { title: "Get paid.", text: "You can collect the money for the call 24 hours after the call ends." },
  ],
  exampleScreen: "Example screen",
  examplePicture: "Example picture",
  /** What a person hears who has the picture of a call read aloud. */
  callPicture: "A video call between {host} and {follower}: one of them fills the screen, smiling, and the other waves from a small box in the corner. Under them are the call's four round buttons, the last one red.",

  // The questions stand last on the page, each one closed until it is pressed (the founder, 9 December 2026).
  know: "Common questions",
  answers: [
    {
      q: "What does it cost?",
      // `{hostingPercent}`: Connect's own part of the fee. `{percent}` and `{cents}`: the whole fee for a host and a card from the United States. `{payoutCents}`: what collecting costs.
      a: "Joining is free and there is no monthly fee. Of each payment a follower makes, {app}'s fee for hosting is {hostingPercent}%, and the card payment company, Stripe, has its own payment processing fee. For a host in the United States, with a card from the United States, that is {percent}% plus {cents, plural, one {# cent} other {# cents}} in all. Collecting your money costs {payoutCents, plural, one {# cent} other {# cents}} each time. You see the exact rates for your country on the sign-up form, before you apply.",
    },
    {
      q: "When do I get the money?",
      a: "The money for a call is ready 24 hours after the call ends at the earliest: later if the follower has not paid yet, asks for a refund, or his bank disputes the payment. In some countries Stripe itself makes new money available only after some days. You can collect once every 24 hours. Then Stripe pays your bank on its own schedule; for a host in the United States a first payout typically takes 7 to 14 days.",
    },
    {
      q: "Who can book me?",
      a: "Anyone who is 18 or older and has a {app} account can ask, unless you have blocked them. You decide on every request: accept, decline or propose another time. You can also choose to take requests only from people who have confirmed their ID.",
    },
    { q: "Do followers get my phone number?", a: "No. Calls happen inside {app}, and {app} never asks you for a phone number." },
    // The button it names is the call room's second choice under the red button (src/lib/home/room-words.ts, `endForBoth`), written here without its full stop.
    { q: "What if a call goes badly?", a: "Press the red button, then \"End call now, for both\". The call ends for both of you. Then you can block the person or report them." },
    // `{price}`: the lowest price a host can set.
    { q: "Can I choose my own price?", a: "Yes, from {price} for 15 minutes, in US dollars." },
  ],

  who: "Who can be a host",
  /**
   * Two readings in English only: "an Instagram account", but "a TikTok account" and "a YouTube account". The list
   * may begin with any of the three; the first is read when it begins with Instagram.
   */
  whoCreatorAn: "You are a creator with an {networks} account, and you want to talk with your followers.",
  whoCreatorA: "You are a creator with a {networks} account, and you want to talk with your followers.",
  /** Two and three networks in a row, as `{networks}` then says them. One network is its own name alone. */
  networksTwo: "{first} or {second}",
  networksThree: "{first}, {second} or {third}",
  whoAdult: "You are 18 or older.",
  /** The founder's words (11 December 2026). The countries follow it, each by its name, in plain view. */
  whoCountry: "You live in one of these countries.",
  /** The line of the countries' names under it, with its full stop. Two names in a row are joined as a host's card joins her languages (src/lib/home/host-card-words.ts, `list`). */
  countries: "{countries}.",
  whoId: "You can confirm who you are with a photo of your ID and a selfie. You do this before you accept your first call.",
  whoBank: "You have a bank account, to be paid.",
  instagramKind: "Instagram needs a Creator or Business account. Switching is free.",

  ready: "Ready?",
  after: "You create a {app} account and fill in your host profile. Then you connect your {networks} account, so followers know the page is really yours.",
  /** The same for someone who is signed in already and has no host profile yet. */
  afterMember: "You fill in your host profile. Then you connect your {networks} account, so followers know the page is really yours.",

  // (What "Create my account" says to a person on her way to the Hosting page is with that page's own sentences: `hostingNext`, src/lib/home/sign-in-words.ts.)
} as const;

type BecomeWords = typeof BECOME;

/**
 * The one button of the page, by who is looking. Anyone with no host profile reads "Become a host" (the founder,
 * 9 December 2026), also while no network can be connected yet. `becomeHost`: that word as the front page says it
 * (the area "front"), so that the link there and the button here are one word in every language.
 */
export function becomeButton(viewer: BecomeViewer, words: BecomeWords, becomeHost: string): { label: string; href: string } {
  if (viewer === "live" || viewer === "stopped") return { label: words.goToHosting, href: HOSTING };
  if (viewer === "started") return { label: words.continueSetup, href: HOSTING };
  return { label: becomeHost, href: viewer === "visitor" ? BECOME_SIGN_UP : HOSTING };
}

/** The three networks by their own names, which no language changes, in the order the page names them. */
const NETWORKS = [
  ["instagram", "Instagram"],
  ["tiktok", "TikTok"],
  ["youtube", "YouTube"],
] as const;

/** The networks that can be connected today; all three when none can. */
function networksOf(on: NetworksOn): string[] {
  const named = NETWORKS.filter(([key]) => on[key]).map(([, name]) => name);
  return named.length > 0 ? named : NETWORKS.map(([, name]) => name);
}

/**
 * "Instagram, TikTok or YouTube", with only the networks that can be connected today; all three when none can.
 * (There are never more than three, so the row is two sentences of this page's own. A helper that joins a list of
 * any length with "or" is not built yet: plans/171, piece 3a.)
 */
export function networkNames(words: BecomeWords, on: NetworksOn, language: string): string {
  const [first, second, third] = networksOf(on);
  if (third) return say(words.networksThree, { first, second, third }, language);
  return second ? say(words.networksTwo, { first, second }, language) : first;
}

/** "You are a creator with an Instagram, TikTok or YouTube account, …": "an" only where the row begins with Instagram. */
export function whoCreator(words: BecomeWords, on: NetworksOn, language: string): string {
  const an = networksOf(on)[0] === "Instagram";
  const sentence = an ? words.whoCreatorAn : words.whoCreatorA;
  return say(sentence, { networks: networksInside(words, on, sentence, an ? BECOME.whoCreatorAn : BECOME.whoCreatorA, language) }, language);
}

/**
 * The row of networks for the inside of a sentence: in English while that sentence still waits for its translation,
 * so nobody reads "an Instagram oder YouTube account" (as `sentenceLanguage` does for a day or an hour).
 */
function networksInside(words: BecomeWords, on: NetworksOn, sentence: string, english: string, language: string): string {
  const inside = sentenceLanguage(sentence, english, language as Language);
  return networkNames(inside === language ? words : BECOME, on, inside);
}

/**
 * What happens after the button: only for someone who has not begun a host profile, and only while a network can
 * be connected. Nothing for anyone else.
 */
export function afterSaid(words: BecomeWords, viewer: BecomeViewer, on: NetworksOn, language: string): string | null {
  if (!on.instagram && !on.tiktok && !on.youtube) return null;
  if (viewer === "visitor") return say(words.after, { app: APP_NAME, networks: networksInside(words, on, words.after, BECOME.after, language) }, language);
  return viewer === "member" ? say(words.afterMember, { networks: networksInside(words, on, words.afterMember, BECOME.afterMember, language) }, language) : null;
}

/** "4.9", "2": hundredths of a percent as a percentage, without a needless ".0", as the reader's language writes a number ("4,9"). */
function percentIn(bps: number, language: string): string {
  try {
    return new Intl.NumberFormat(language, { maximumFractionDigits: 2 }).format(bps / 100);
  } catch {
    return String(bps / 100);
  }
}

/** The six questions with their answers, each amount and rate taken from the terms the code charges by. */
export function becomeAnswers(words: BecomeWords, language: string): { q: string; a: string }[] {
  const [cost, money, who, phone, badly, price] = words.answers;
  const rates = {
    app: APP_NAME,
    hostingPercent: percentIn(CONNECT_PART_BPS, language),
    percent: percentIn(DEFAULT_FEE_TERMS.percentBps, language),
    cents: DEFAULT_FEE_TERMS.fixedCents,
    payoutCents: PAYOUT_FEE_CENTS,
  };
  return [
    { q: cost.q, a: say(cost.a, rates, language) },
    { q: money.q, a: money.a },
    { q: who.q, a: say(who.a, { app: APP_NAME }, language) },
    { q: phone.q, a: say(phone.a, { app: APP_NAME }, language) },
    { q: badly.q, a: badly.a },
    { q: price.q, a: say(price.a, { price: moneyText(MIN_PRICE_PER_15_CENTS) }, language) },
  ];
}

/**
 * A country's name for a reader. English reads as the list has always written it; another language is asked of the
 * server's own knowledge of country names, so nobody translates them. (The smallest form of it, for this one line:
 * a helper for country names that every screen shares is not built yet.)
 */
function countryNamesIn(countries: readonly HostCountry[], language: Language): HostCountry[] {
  if (language === ENGLISH) return [...countries];
  try {
    const names = new Intl.DisplayNames(language, { type: "region" });
    return countries.map((country) => ({ code: country.code, name: names.of(country.code) ?? country.name }));
  } catch {
    // A server that does not know the language: English, as everywhere.
    return [...countries];
  }
}

/**
 * The countries a host can apply from, by name in one line: the United States first (the founder, 11 December
 * 2026), then the others in the order of their names. In English that is the order they were given in; in another
 * language they are put in the order of their names there.
 *
 * `list`: two names in a row, as a host's card says it (the area "host-card").
 */
export function countriesLine(words: BecomeWords, list: typeof HOST_CARD_WORDS.list, countries: readonly HostCountry[], language: Language): string {
  const named = countryNamesIn(countries, language);
  const home = named.filter((country) => country.code === HOME_COUNTRY);
  const others = named.filter((country) => country.code !== HOME_COUNTRY);
  if (language !== ENGLISH) others.sort((a, b) => a.name.localeCompare(b.name, language));
  const names = [...home, ...others].map((country) => country.name);
  const row = names.slice(1).reduce((before, next) => say(list, { before, next }, language), names[0] ?? "");
  return say(words.countries, { countries: row }, language);
}

/** Whether a page a person is carried to after signing up is the Hosting page: then "Create my account" says what comes next. */
export const leadsToHosting = (next: string) => next === HOSTING;
