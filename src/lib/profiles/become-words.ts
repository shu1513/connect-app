/**
 * The words of the public page "Become a host" (plans/108-become-a-host-page.md): what a creator who has never
 * heard of Connect reads before she signs up. Kept apart from the page so that a test can pin them, and so that
 * every amount and rate on the page is worked out from the terms the code charges by and cannot drift from them.
 *
 * No database and no network.
 */
import { moneyText } from "@/lib/format";
import { CONNECT_PART_BPS } from "@/lib/payments/fee-parts";
import { DEFAULT_FEE_TERMS, MIN_PRICE_PER_15_CENTS, PAYOUT_FEE_CENTS } from "@/lib/payments/pricing";
import { APP_NAME } from "@/lib/home/app-name";
import { HOME_COUNTRY, type HostCountry } from "./countries";

export const BECOME_PATH = "/become-a-host";

/** Where every button leads in the end: the Hosting page. A visitor is carried there through sign-up or sign-in. */
const HOSTING = "/host";
export const BECOME_SIGN_UP = `/signup?next=${encodeURIComponent(HOSTING)}`;
export const BECOME_SIGN_IN = `/login?next=${encodeURIComponent(HOSTING)}`;

/** The made-up call of the page's pictures: Sam books one hour with Maya, whose price is $25.00 for 15 minutes. */
export const BECOME_STORY = { host: "Maya", follower: "Sam", handle: "maya", pricePer15Cents: 2500, minutes: 60 } as const;

const percentOf = (bps: number) => String(bps / 100);

/**
 * Who is looking at the page: nobody signed in, a member with no host profile, a host whose profile waits to go
 * live, a host whose page is live, or a host whose profile was declined or suspended ("stopped": only staff can
 * change that, so she is not told to continue a setup).
 */
export type BecomeViewer = "visitor" | "member" | "started" | "live" | "stopped";

/**
 * The one button of the page, by who is looking. Anyone with no host profile reads "Become a host" (the founder,
 * 9 December 2026), also while no network can be connected yet.
 */
export function becomeButton(viewer: BecomeViewer): { label: string; href: string } {
  if (viewer === "live" || viewer === "stopped") return { label: "Go to Hosting", href: HOSTING };
  if (viewer === "started") return { label: "Continue host setup", href: HOSTING };
  return { label: "Become a host", href: viewer === "visitor" ? BECOME_SIGN_UP : HOSTING };
}

export type NetworksOn = { instagram: boolean; tiktok: boolean; youtube: boolean };

/** "Instagram, TikTok or YouTube", with only the networks that can be connected today; all three when none can. */
export function networkNames(on: NetworksOn): string {
  const all = [on.instagram && "Instagram", on.tiktok && "TikTok", on.youtube && "YouTube"].filter((name): name is string => Boolean(name));
  const names = all.length > 0 ? all : ["Instagram", "TikTok", "YouTube"];
  return names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} or ${names[names.length - 1]}`;
}

const rate = `${percentOf(DEFAULT_FEE_TERMS.percentBps)}% plus ${DEFAULT_FEE_TERMS.fixedCents} cents`;

export const BECOME = {
  title: "Become a host",
  // The card a chat app makes from the page's address.
  cardTitle: `Become a host on ${APP_NAME}`,
  cardLine: "Offer private video calls to your followers. Set your price and choose your hours.",
  cardPicture: "Get paid to talk with your followers",

  // The founder's (13 December 2026). It began with "Become a host."; the button under it says that.
  heading: "Get paid to talk with your followers.",
  intro: `Your followers want to talk to you. On ${APP_NAME} they book a private video call with you. You set the price and choose when you are free.`,
  signIn: "Sign in",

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

  // The questions stand last on the page, each one closed until it is pressed (the founder, 9 December 2026).
  know: "Common questions",
  answers: [
    {
      q: "What does it cost?",
      a: `Joining is free and there is no monthly fee. Of each payment a follower makes, ${APP_NAME}'s fee for hosting is ${percentOf(CONNECT_PART_BPS)}%, and the card payment company, Stripe, has its own payment processing fee. For a host in the United States, with a card from the United States, that is ${rate} in all. Collecting your money costs ${PAYOUT_FEE_CENTS} cents each time. You see the exact rates for your country on the sign-up form, before you apply.`,
    },
    {
      q: "When do I get the money?",
      a: "The money for a call is ready 24 hours after the call ends at the earliest: later if the follower has not paid yet, asks for a refund, or his bank disputes the payment. In some countries Stripe itself makes new money available only after some days. You can collect once every 24 hours. Then Stripe pays your bank on its own schedule; for a host in the United States a first payout typically takes 7 to 14 days.",
    },
    {
      q: "Who can book me?",
      a: `Anyone who is 18 or older and has a ${APP_NAME} account can ask, unless you have blocked them. You decide on every request: accept, decline or propose another time. You can also choose to take requests only from people who have confirmed their ID.`,
    },
    { q: "Do followers get my phone number?", a: `No. Calls happen inside ${APP_NAME}, and ${APP_NAME} never asks you for a phone number.` },
    { q: "What if a call goes badly?", a: "Press the red button, then \"End call now, for both\". The call ends for both of you. Then you can block the person or report them." },
    { q: "Can I choose my own price?", a: `Yes, from ${moneyText(MIN_PRICE_PER_15_CENTS)} for 15 minutes, in US dollars.` },
  ],

  who: "Who can be a host",
  /** "an Instagram account", but "a TikTok account" and "a YouTube account": the list may begin with any of the three. */
  whoCreator: (names: string) => `You are a creator with ${names.startsWith("Instagram") ? "an" : "a"} ${names} account, and you want to talk with your followers.`,
  whoAdult: "You are 18 or older.",
  /** The founder's words (11 December 2026). The countries follow it, each by its name, in plain view. */
  whoCountry: "You live in one of these countries.",
  whoId: "You can confirm who you are with a photo of your ID and a selfie. You do this before you accept your first call.",
  whoBank: "You have a bank account, to be paid.",
  instagramKind: "Instagram needs a Creator or Business account. Switching is free.",

  ready: "Ready?",
  after: (names: string) => `You create a ${APP_NAME} account and fill in your host profile. Then you connect your ${names} account, so followers know the page is really yours.`,
  /** The same for someone who is signed in already and has no host profile yet. */
  afterMember: (names: string) => `You fill in your host profile. Then you connect your ${names} account, so followers know the page is really yours.`,

  // On "Create your account", for a person on her way to the Hosting page.
  signUpLine: `First create your ${APP_NAME} account. Then you set up your host page.`,
} as const;

/**
 * The countries a host can apply from, by name in one line: the United States first (the founder, 11 December
 * 2026), then the others in the order they were given, which is the order of their names.
 */
export function countriesLine(countries: readonly HostCountry[]): string {
  const home = countries.filter((country) => country.code === HOME_COUNTRY);
  const others = countries.filter((country) => country.code !== HOME_COUNTRY);
  return `${[...home, ...others].map((country) => country.name).join(", ")}.`;
}

/** Whether a page a person is carried to after signing up is the Hosting page: then "Create your account" says what comes next. */
export const leadsToHosting = (next: string) => next === HOSTING;
