/**
 * The words of the public page "Become a host" (plans/108-become-a-host-page.md): what a creator who has never
 * heard of Connect reads before she signs up. Kept apart from the page so that a test can pin them, and so that
 * every amount and rate on the page is worked out from the terms the code charges by and cannot drift from them.
 *
 * No database and no network.
 */
import { moneyText } from "@/lib/format";
import { CONNECT_PART_BPS, feeParts } from "@/lib/payments/fee-parts";
import { DEFAULT_FEE_TERMS, MIN_PRICE_PER_15_CENTS, PAYOUT_FEE_CENTS, splitCharge } from "@/lib/payments/pricing";

export const BECOME_PATH = "/become-a-host";

/** Where every button leads in the end: the Hosting page. A visitor is carried there through sign-up or sign-in. */
const HOSTING = "/host";
export const BECOME_SIGN_UP = `/signup?next=${encodeURIComponent(HOSTING)}`;
export const BECOME_SIGN_IN = `/login?next=${encodeURIComponent(HOSTING)}`;

/** The made-up call of the page's one story: Sam books one hour with Maya, whose price is $25.00 for 15 minutes. */
export const BECOME_STORY = { host: "Maya", follower: "Sam", handle: "maya", pricePer15Cents: 2500, minutes: 60 } as const;

const percentOf = (bps: number) => String(bps / 100);

/**
 * The money example (the founder, 9 December 2026: a $100 example, and say what the money goes into, with the
 * percentages). For a host in the United States and a card from the United States: the terms every page starts from.
 */
export function becomeExample(): { paid: string; host: string; fees: string; frame: string; promise: string } {
  const terms = DEFAULT_FEE_TERMS;
  const paidCents = BECOME_STORY.pricePer15Cents * (BECOME_STORY.minutes / 15);
  const split = splitCharge(paidCents, terms, false);
  const parts = feeParts({ paidCents, feeCents: split.feeCents, percentBps: terms.percentBps });
  return {
    paid: moneyText(paidCents),
    host: moneyText(split.hostShareCents),
    fees:
      `Connect's fee for hosting is ${percentOf(CONNECT_PART_BPS)}%: ${moneyText(parts.connectCents)}. ` +
      `Stripe, the card payment company, has a payment processing fee of ${percentOf(terms.percentBps - CONNECT_PART_BPS)}% plus ${terms.fixedCents} cents: ${moneyText(parts.stripeCents)}.`,
    frame: `(A host in the United States, a follower paying with a card from the United States. Before your own taxes. Collecting the money to your bank costs ${PAYOUT_FEE_CENTS} cents.)`,
    promise: "This is an example, not a promise. What you earn depends on your price and on how many followers book.",
  };
}

/** Who is looking: a visitor, a signed-in person with no host profile, a host who has started, a host whose page is live. */
/**
 * Who is looking at the page: nobody signed in, a member with no host profile, a host whose profile waits to go
 * live, a host whose page is live, or a host whose profile was declined or suspended ("stopped": only staff can
 * change that, so she is not told to continue a setup).
 */
export type BecomeViewer = "visitor" | "member" | "started" | "live" | "stopped";

/**
 * The one button of the page, by who is looking. `canConnect`: whether at least one network can be connected today;
 * while none can, nobody is promised a page that goes live.
 */
export function becomeButton(viewer: BecomeViewer, canConnect: boolean): { label: string; href: string } {
  if (viewer === "live" || viewer === "stopped") return { label: "Go to Hosting", href: HOSTING };
  if (viewer === "started") return { label: "Continue host setup", href: HOSTING };
  if (!canConnect) return { label: "Start my host profile", href: viewer === "visitor" ? BECOME_SIGN_UP : HOSTING };
  return viewer === "visitor" ? { label: "Become a host", href: BECOME_SIGN_UP } : { label: "Set up my host page", href: HOSTING };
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
  cardTitle: "Become a host on Connect",
  cardLine: "Offer private video calls to your followers. Set your price, choose your hours and share your own link.",
  cardPicture: "Get paid to talk with your followers",

  heading: "Become a host. Get paid to talk with your followers.",
  intro: "Your followers want to talk to you. On Connect they book a private video call with you. You set the price and choose when you are free.",
  free: "Free to join. No monthly fee.",
  signIn: "Sign in",
  // While no network can be connected: said beside the button, before anyone gives an email address. No date is promised.
  notYet: "You can save your profile today. New host pages cannot go live yet.",
  /** The same for a host who has saved her profile already. */
  notYetStarted: "New host pages cannot go live yet.",

  how: "How it works",
  steps: [
    { title: "Share your link.", text: "You get your own Connect link. Put it in your bio or send it in a message." },
    { title: "Followers ask for a time.", text: "You set your hours. When a request comes in, you accept it, decline it or propose another time." },
    { title: "Talk with your follower.", text: "A private video call, just the two of you, right in your phone's or computer's browser. Nothing to install." },
    { title: "Get paid.", text: "The money for a call is ready 24 hours after the call ends, at the earliest. You collect it to your bank with one button." },
  ],
  exampleLink: "Example host link",
  // The names of the "Share your link" list, in the founder's order (plans/87-share-menu.md).
  shareTo: ["Instagram", "TikTok", "X", "Facebook", "Linktree"],
  exampleScreen: "Example screen",
  drawing: "Drawing of a call",
  /** The clock of a booked call, as the real room words it ("Time left", src/lib/call-page/room-words.ts), with a made-up time. */
  drawnTimeLeft: "Time left 42:10",

  exampleTitle: "An example",

  back: "Your followers come back",
  regulars: { title: "Regulars.", text: "Sam can ask again from the same link. A request from someone you have talked with says how many calls you have had, and you can keep a time for that person." },
  members: { title: "Members.", text: "Invite a follower you have talked with to become a member. A member pays you every month for talk time, at a price and for an amount of time you choose." },

  know: "Good to know",
  answers: [
    {
      q: "What does it cost?",
      a: `Joining is free and there is no monthly fee. Of each payment a follower makes, Connect's fee for hosting is ${percentOf(CONNECT_PART_BPS)}%, and Stripe, the card payment company, has its own payment processing fee. For a host in the United States, with a card from the United States, that is ${rate} in all. Collecting your money costs ${PAYOUT_FEE_CENTS} cents each time. You see the exact rates for your country on the sign-up form, before you apply.`,
    },
    {
      q: "When do I get the money?",
      a: "The money for a call is ready 24 hours after the call ends at the earliest: later if the follower has not paid yet, asks for a refund, or his bank disputes the payment. In some countries Stripe itself makes new money available only after some days. You can collect once every 24 hours. Then Stripe pays your bank on its own schedule; for a host in the United States a first payout typically takes 7 to 14 days.",
    },
    {
      q: "Who can book me?",
      a: "Anyone who is 18 or older and has a Connect account can ask, unless you have blocked them. You decide on every request: accept, decline or propose another time. A member books your open times with the time he has paid for, without asking again. You can also choose to take requests only from people who have confirmed their ID.",
    },
    { q: "Do followers get my phone number?", a: "No. Calls happen inside Connect, and Connect never asks you for a phone number." },
    { q: "What if a call goes badly?", a: "Press \"End call now\" and confirm. The call ends for both of you. Then you can block the person or report them." },
    { q: "Can I choose my own price?", a: `Yes, from ${moneyText(MIN_PRICE_PER_15_CENTS)} for 15 minutes, in US dollars.` },
  ],

  who: "Who can be a host",
  /** "an Instagram account", but "a TikTok account" and "a YouTube account": the list may begin with any of the three. */
  whoCreator: (names: string) => `You are a creator with ${names.startsWith("Instagram") ? "an" : "a"} ${names} account, and you want to talk with your followers.`,
  whoAdult: "You are 18 or older.",
  whoCountry: "You live in a country where Connect can pay hosts.",
  seeCountries: "See the countries",
  whoId: "You can confirm who you are with a photo of your ID and a selfie. You do this before you accept your first call.",
  whoBank: "You have a bank account, to be paid.",
  instagramKind: "Instagram needs a Creator or Business account. Switching is free.",

  ready: "Ready?",
  after: (names: string) => `You create a Connect account and fill in your host profile. Then you connect your ${names} account, so followers know the page is really yours.`,
  /** The same for someone who is signed in already and has no host profile yet. */
  afterMember: (names: string) => `You fill in your host profile. Then you connect your ${names} account, so followers know the page is really yours.`,

  // On "Create your account", for a person on her way to the Hosting page.
  signUpLine: "First create your Connect account. Then you set up your host page.",
} as const;

/** Whether a page a person is carried to after signing up is the Hosting page: then "Create your account" says what comes next. */
export const leadsToHosting = (next: string) => next === HOSTING;
