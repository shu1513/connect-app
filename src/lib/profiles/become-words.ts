/**
 * The words of the public page "Become a host" (plans/108-become-a-host-page.md): what a creator who has never
 * heard of Connect reads before she signs up. Kept apart from the page so that a test can pin them, and so that
 * every amount and rate on the page is worked out from the terms the code charges by and cannot drift from them.
 *
 * `BECOME` holds sentences only (the area "become", plans/171-the-app-in-your-language/03-a-hosts-way.md, piece
 * 3b): each is written whole, with a name in braces where the code puts something in. The functions that pick and
 * fill one stand below it. Only the website reads it. Not in it: "Become a host", the name on the browser's tab (the
 * front page's word, ./front-words.ts), "Sign in" (the sign-in page's), and the card a chat app makes from the
 * page's address (`BECOME_CARD`, English for good).
 *
 * No database and no network.
 */
import { moneyText } from "@/lib/format";
import { APP_NAME } from "@/lib/home/app-name";
import type { HOST_CARD_WORDS } from "@/lib/home/host-card-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { sentenceLanguage } from "@/lib/home/day-names";
import { percentIn } from "@/lib/home/percent";
import { say } from "@/lib/home/say";
import { CONNECT_PART_BPS } from "@/lib/payments/fee-parts";
import { DEFAULT_FEE_TERMS, MIN_PRICE_PER_15_CENTS, PAYOUT_FEE_CENTS } from "@/lib/payments/pricing";
import { countryNamesIn, HOME_COUNTRY, type HostCountry } from "./countries";

/**
 * The page's address (the founder, 28 December 2026: "/creators"; he no longer wants the word "host" in it). It was
 * "/become-a-host": that address, and everything under it, leads on to this one for good (next.config.ts). The
 * page's pictures are in public/creators, so they are under this address too.
 */
export const BECOME_PATH = "/creators";

/** Where the button of a host who has finished leads: the Hosting page. */
const HOSTING = "/host";
/**
 * Where it leads for everyone who has not: the small screens of starting out
 * (plans/181-steps-on-their-own-pages.md). A visitor is carried there through sign-up or sign-in, so the link in
 * her confirmation email opens step 2, not the Hosting page.
 */
const START = "/start";
export const BECOME_SIGN_UP = `/signup?next=${encodeURIComponent(START)}`;
/**
 * Whether the page a person is carried to after signing up is where hosting starts, as it is for someone who
 * pressed "Start": then the three large steps stand beside the form (plans/180-three-large-steps.md). A link from
 * before plans/181 names the Hosting page, which sends her on to the same screens.
 */
export const leadsToHosting = (next: string): boolean => next === START || next === HOSTING;
export const BECOME_SIGN_IN = `/login?next=${encodeURIComponent(START)}`;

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
 * `{app}`: the app's name. `{networks}`: the networks that can be connected, by their own names ("Instagram, YouTube
 * or TikTok"). `{host}`, `{follower}`: the two made-up people of the page's pictures. An amount of money is
 * written "$1.00" in every language; a percentage is a number the reader's language writes its own way.
 */
export const BECOME = {
  // The founder's (13 December 2026). It began with "Become a host."; the button under it said that then, and reads "Start" now.
  heading: "Get paid to talk with your followers.",
  intro: "Your followers want to talk to you. On {app} they book a private video call with you. You set the price and choose when you are free.",

  // The one button. For anyone with no host profile yet: "Start" (the founder, 26 December 2026: "No one knows what a
  // host is"). Before, it read "Become a host", the front page's word, which the link on the front page still says.
  start: "Start",
  // And for someone who has a host profile already.
  goToHosting: "Go to Hosting",
  continueSetup: "Continue host setup",

  how: "How it works",
  steps: [
    // All four are the founder's words: the titles of 13 December 2026, the sentences of 26 December 2026 (the fourth is that of 13 December without its last word, "ends").
    { title: "Set your available hours and rate.", text: "You choose the hours you want to take a call and how much you charge." },
    // "it" is the request the title names: the sentence that said so once more was taken off.
    { title: "Followers request a call with you.", text: "You can choose to accept it or decline it." },
    { title: "Talk with your follower.", text: "A private one-on-one call between you two." },
    // When the money can come later than 24 hours is said under "When do I get the money?", further down the page.
    { title: "Get paid.", text: "You can collect the money for the call 24 hours after the call." },
  ],
  /** What a person hears who has the picture of a call read aloud. */
  callPicture: "A video call between {host} and {follower}: one of them fills the screen, smiling, and the other waves from a small box in the corner. Under them are the call's four round buttons, the last one red.",

  // The questions stand last on the page, each one closed until it is pressed (the founder, 9 December 2026).
  know: "Common questions",
  answers: [
    {
      q: "What does it cost?",
      // The founder's (26 December 2026): each of the two fees with its own rate and no total, and what collecting costs named as Stripe's fee.
      // Since 28 December 2026 what collecting costs is said with the sentence of her fee list (`collection` in fee-terms.ts), also his: Stripe charges
      // for each payment to a bank, not for each collection, so it is no longer called a fee Stripe "has" each time she collects.
      // `{hostingPercent}`: Connect's own part of the fee. `{stripePercent}` and `{cents}`: the rest of it, for a host and a card from the United States. `{payoutCents}`: what collecting costs.
      a: "Joining is free and there is no monthly fee. {app}'s fee for hosting is {hostingPercent}% of each payment. Stripe, the card payment company, has a payment processing fee of {stripePercent}% plus {cents, plural, one {# cent} other {# cents}} for a host and a card in the United States. In addition, a {payoutCents}¢ payout fee is taken each time you collect to cover Stripe's charges to send money to your bank. Other countries have other rates; you see yours on the sign-up form, before you apply.",
    },
    {
      q: "When do I get the money?",
      a: "The money for a call is ready 24 hours after the call ends at the earliest: later if the follower has not paid yet, asks for a refund, or his bank disputes the payment. In some countries Stripe itself makes new money available only after some days. You can collect whenever money is ready. Then Stripe pays your bank on its own schedule; for a host in the United States a first payout typically takes 7 to 14 days.",
    },
    {
      q: "Who can book me?",
      a: "Anyone who is 18 or older and has a {app} account can ask, unless you have blocked them. You decide on every request: accept, decline or propose another time. You can also choose to take requests only from people who have confirmed their ID.",
    },
    // "Do followers get my phone number?" stood here until the founder took it off (26 December 2026).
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
  whoId: "You can confirm who you are with a photo of your ID and a selfie.",
  whoBank: "You have a bank account, to be paid.",
  instagramKind: "Instagram needs a Creator or Business account. Switching is free.",

  ready: "Ready?",
  after: "You create a {app} account and fill in your host profile. Then you connect your {networks} account, so followers know the page is really yours.",
  /** The same for someone who is signed in already and has no host profile yet. */
  afterMember: "You fill in your host profile. Then you connect your {networks} account, so followers know the page is really yours.",
} as const;

type BecomeWords = typeof BECOME;

/**
 * The one button of the page, by who is looking. Anyone with no host profile reads "Start" (the founder,
 * 26 December 2026), also while no network can be connected yet.
 */
export function becomeButton(viewer: BecomeViewer, words: BecomeWords): { label: string; href: string } {
  if (viewer === "live" || viewer === "stopped") return { label: words.goToHosting, href: HOSTING };
  if (viewer === "started") return { label: words.continueSetup, href: START };
  return { label: words.start, href: viewer === "visitor" ? BECOME_SIGN_UP : START };
}

/** The three networks by their own names, which no language changes, in the order the page names them: YouTube before TikTok (the founder, 26 December 2026). */
const NETWORKS = [
  ["instagram", "Instagram"],
  ["youtube", "YouTube"],
  ["tiktok", "TikTok"],
] as const;

/** The networks that can be connected today; all three when none can. */
function networksOf(on: NetworksOn): string[] {
  const named = NETWORKS.filter(([key]) => on[key]).map(([, name]) => name);
  return named.length > 0 ? named : NETWORKS.map(([, name]) => name);
}

/**
 * "Instagram, YouTube or TikTok", with only the networks that can be connected today; all three when none can.
 * (There are never more than three, so the row is two sentences of this page's own. A helper that joins a list of
 * any length with "or" is not built yet: plans/171, piece 3a.)
 */
export function networkNames(words: BecomeWords, on: NetworksOn, language: string): string {
  const [first, second, third] = networksOf(on);
  if (third) return say(words.networksThree, { first, second, third }, language);
  return second ? say(words.networksTwo, { first, second }, language) : first;
}

/** "You are a creator with an Instagram, YouTube or TikTok account, …": "an" only where the row begins with Instagram. */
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

/** The five questions with their answers, each amount and rate taken from the terms the code charges by. */
export function becomeAnswers(words: BecomeWords, language: string): { q: string; a: string }[] {
  const [cost, money, who, badly, price] = words.answers;
  const rates = {
    app: APP_NAME,
    hostingPercent: percentIn(CONNECT_PART_BPS, language),
    stripePercent: percentIn(DEFAULT_FEE_TERMS.percentBps - CONNECT_PART_BPS, language),
    cents: DEFAULT_FEE_TERMS.fixedCents,
    payoutCents: PAYOUT_FEE_CENTS,
  };
  return [
    { q: cost.q, a: say(cost.a, rates, language) },
    { q: money.q, a: money.a },
    { q: who.q, a: say(who.a, { app: APP_NAME }, language) },
    { q: badly.q, a: badly.a },
    { q: price.q, a: say(price.a, { price: moneyText(MIN_PRICE_PER_15_CENTS) }, language) },
  ];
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
