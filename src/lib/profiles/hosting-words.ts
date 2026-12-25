/**
 * The words of the Hosting page that the website and the phone app both say
 * (plans/45-phone-apps/14-becoming-a-host.md, section 3 of the code-level plan): the list
 * "Getting started", the box at the top for a host who still owes an answer, "business or
 * private", and the sentence applying answers with. (Where a profile stands, the profile's form and the two rules
 * are in src/lib/home/host-profile-words.ts since plans/171, piece 3d.)
 *
 * One file, so that the two can never drift apart. Plain words with no database, pinned by a
 * test. Nothing here is about a project, a contribution, a diary or a tip.
 */

import { inSentence, SIX_NAMES_OR } from "./countries";
import { APP_NAME } from "@/lib/home/app-name";
import { HOSTING_FRAME_WORDS, startPlan, withoutStretches, type StartFacts, type StartKey } from "@/lib/home/hosting-frame-words";
import { FOLLOWING_WORDS } from "@/lib/home/following-words";
import { partsOf, say } from "@/lib/home/say";
import { HOST_TERMS, hostBoxSaid } from "./host-terms-words";
import { ACCOUNT_WORDS as ACCOUNT_PAGE_WORDS } from "@/lib/account/account-words";
import { ACCOUNTS_WORDS } from "@/lib/home/accounts-words";
import { ACCOUNTS_TERMS } from "./accounts-terms";
import { HOSTING_REFUSALS } from "./hosting-refusals";

/**
 * The frame of the page, "Getting started", applying and what a host agrees to are said in the reader's language
 * since plans/171, piece 3c: their sentences stand in the areas "hosting" (src/lib/home/hosting-frame-words.ts)
 * and "host-terms" (./host-terms-words.ts). The entries marked "English copy" below are those sentences in
 * English, with the site's name filled in, for the check scripts, the tests, and the pieces of this page that are
 * not moved yet. No screen reads them any more.
 */
const FRAME = HOSTING_FRAME_WORDS;
const english = (sentence: string) => say(sentence, { app: APP_NAME }, "en");

export const HOSTING_WORDS = {
  // English copies (the area "hosting").
  startTitle: FRAME.startTitle,
  startIntro: FRAME.startIntro,

  // "Business or private" (plans/46, decision 10). English copies (the area "host-terms").
  sellerQuestion: HOST_TERMS.sellerQuestion,
  sellerPrivate: HOST_TERMS.sellerPrivate,
  sellerBusiness: HOST_TERMS.sellerBusiness,
  sellerHint: HOST_TERMS.sellerHint,

  // The forms.
  // English copies (the area "hosting").
  applyIntro: english(FRAME.applyIntro),
  applyConnected: FRAME.applyConnected,

  // What each step answers with.
  // English copies (the area "hosting").
  applied: FRAME.applied,
  appliedLive: FRAME.appliedLive,
  // An English copy (the area "hosting").
  boxSaved: FRAME.boxSaved,
  // An English copy of the Following page's word (the area "following"), for the steps of this page that are not moved yet.
  wentWrong: FOLLOWING_WORDS.wentWrong,

  // An English copy (the area "hosting"), as the phone apps say it: without the website's link.
  paused: withoutStretches(FRAME.paused, ["why"]),

  // Said by the phone app only (plans/45-phone-apps/14-becoming-a-host.md).
  // English copies (the area "hosting").
  onWebsite: english(FRAME.onWebsite),
  payoutsLastKnown: english(FRAME.payoutsLastKnown),
  /**
   * The beginning of the sentence beside the tick, for copies of the phone app from before plans/171, piece 3c,
   * which put the documents' names after it themselves. A copy since then is sent the whole sentence
   * (`HOST_TERMS.tickOne`).
   */
  agreementTick: "I have read and accept the",
} as const;

/**
 * A host changes her country herself while nobody has asked her for a call or paid her
 * (plans/83-a-host-changes-her-country.md, part 1). On the website and, through the app's door, in the phone apps.
 */
export const COUNTRY_WORDS = {
  open: "Change my country",
  hint: `You can change this at once because you have not been paid through ${APP_NAME} yet. If you have started payout setup, it starts again from the beginning for the new country.`,
  label: "The country I am based in",
  choose: "Choose my country",
  button: "Change my country",
  /** The phone app asks once more before it sends. */
  sure: "Change your country?",
  /** In place of the link, once someone has asked her for a call or paid her. */
  fixed: "(to change it, write to support)",
  notInList: "Choose the country you are based in from the list. For now, hosts can only be paid in those countries.",
  same: "That is already the country on your profile. Nothing was changed.",
  tooLate: "Someone has asked you for a call or paid you in the meantime, so your country can no longer be changed at once. Nothing was changed. Look at your Hosting page again: you can start a move there.",
} as const;

/** What she is told after the change. */
export const countryChanged = (country: string, hadAccount: boolean, where: "website" | "app" = "website") =>
  `Your country is now ${inSentence(country)}.${hadAccount ? (where === "app" ? " Your payout setup starts again for it, under \"Getting started\"." : " Your payout setup starts again for it: press \"Set up payouts\" below.") : ""}`;

/**
 * A host who has customers and money moves to another country (plans/83-a-host-changes-her-country.md, part 2;
 * profiles/move.ts). On the website and, through the app's door, in the phone apps.
 */
export const MOVE_WORDS = {
  open: "I have moved to another country",
  hint: "Stripe never changes the country of a payout account. So a move means a second payout account, for your new country. We send you to Stripe's form, where Stripe checks your address, your ID and your bank there. Until Stripe has finished, nothing changes: you can be booked as before, and your earnings go to the payout account you have now.",
  label: "The country I live in now",
  button: "Start my move",
  /** The phone app asks once more before it sends. */
  sure: "Start your move?",
  goOn: "Continue at Stripe",
  cancel: "Cancel the move",
  cancelSure: "Cancel your move? The new payout account is closed. Nothing else changes.",
  cancelled: "Your move was cancelled. Nothing was changed.",
  noMove: "No move is under way. Nothing was changed.",
  owes: "You cannot change your country while you owe money back or a customer's bank dispute is open. Once that is settled, you can.",
  /**
   * A host with no payout account for whom Connect holds earnings, or to whom a payment is on its way (part 3 of
   * the plan, piece 3c): into one of the six countries only once she has a payout account where she is.
   */
  payoutsFirstHint: `${APP_NAME} holds earnings for you, or a payment to you is on its way. Before you can change to ${SIX_NAMES_OR}, set up payouts for the country you are in now.`,
  payoutsFirst: `${APP_NAME} holds earnings for you, or a payment to you is on its way. Before you can change to ${SIX_NAMES_OR}, set up payouts for the country you are in now. Nothing was changed.`,
  waiting: "Stripe has not finished checking your new payout account. Nothing has changed yet. Look at this page again later, or continue at Stripe if it still needs something from you.",
  notChecked: "We could not ask Stripe about your new payout account just now. Nothing has changed. Please try again in a minute.",
  notStarted: "Stripe's form could not be opened just now. Please try again.",
  switchedSubject: `Your country on ${APP_NAME} has changed`,
  earlierButton: "Update its bank details at Stripe",
  /** After a press that started a move, when Stripe's form could not be opened in the same step. */
  started: "Your move has started. Press \"Continue at Stripe\" to fill in Stripe's form.",
} as const;

/** While a move is under way. */
export const moveUnderWay = (from: string, to: string) =>
  `You are moving to ${inSentence(to)}. Stripe checks your new payout account there. Until Stripe has finished, nothing changes: your page says ${from}, you can be booked as before, and your earnings go to the payout account you have now. That account stays open after the switch.`;
/** Said to a host who starts a second move while one is under way. */
export const moveAlready = (to: string) => `You have already started a move to ${inSentence(to)}. Finish it or cancel it first. Nothing was changed.`;
/** What she is told, on the page and in writing, when the switch is made. */
/**
 * `across`: the country she left, and how hosts are paid there and where she is now ("connect": Connect charges the
 * customer and sends her share; "host": the card is charged in her name, in one of the six countries of plans/78).
 * Between two countries paid Connect's way (or without `across`) the sentence of part 2. In every other move what
 * she earned before the switch stays where it was, with the account she left (plan 83, part 3).
 */
export const moveSwitched = (to: string, across?: { from: string; fromWay: "connect" | "host"; toWay: "connect" | "host" }) => {
  if (!across || (across.fromWay === "connect" && across.toWay === "connect"))
    return `Your country is now ${inSentence(to)}. From now on your earnings go to your new payout account. Your earlier payout account stays open: money you collected before is paid to its bank, and a refund after collecting is taken back from it.`;
  const fromNowOn =
    across.toWay === "host"
      ? "From now on your customers' cards are charged in your name, and your earnings land in your new Stripe account."
      : `From now on ${APP_NAME} holds your earnings and sends them to your new payout account when you collect them.`;
  const before =
    across.fromWay === "host"
      ? `Your earlier Stripe account (${across.from}) stays open: what you earned before the move is still in it, and "Collect earnings" pays it to its bank.`
      : `Your earlier payout account (${across.from}) stays open: what you earned before the move is still sent to it when you press "Collect earnings", and a refund after collecting is taken back from it.`;
  return `Your country is now ${inSentence(to)}. ${fromNowOn} ${before}`;
};
/** Under "Getting paid", for each earlier payout account that is kept open. */
export const earlierAccountWords = (country: string) =>
  `Your earlier payout account (${country}) stays open. Money you collected before your move is paid to its bank, and a refund after collecting is taken back from it.`;

/**
 * The box at the top of the Hosting page, in English: see `hostBoxSaid` (./host-terms-words.ts), which says it in
 * the reader's language. For the check scripts and the tests.
 */
export function hostBoxWords(owed: { agreementOnly: boolean; acceptedBefore: boolean; notice?: "also" | "only" }): { title: string; text: string } {
  return hostBoxSaid(owed, HOST_TERMS, APP_NAME, "en");
}

export type { StartFacts };

/** Which step a line is, for whoever draws it: the website links to its own places, the app to its screens. */
export type StartStep = { key: StartKey; done: boolean; text: string; note?: string; go?: string };

/**
 * "Getting started" in English, each step cut into its sentence, the line under it and its link's words: see
 * `startPlan` and `startReadings` (src/lib/home/hosting-frame-words.ts), which the website's page and the phone
 * apps' door read in the reader's language. For the check scripts, the tests, and what copies of the phone app
 * from before plans/171, piece 3c, put a number in front of themselves.
 */
export function gettingStarted(facts: StartFacts): StartStep[] {
  return startPlan(facts, FRAME.steps).map(({ key, done, sentences, note }) => {
    const go = partsOf(sentences.toDo).flatMap((part) => (typeof part !== "string" && part.mark === "go" ? [part.text] : []))[0];
    return { key, done, text: withoutStretches(sentences.done, ["sr"]).replace("{n}. ", ""), ...(go === undefined ? {} : { go }), ...(note === undefined ? {} : { note }) };
  });
}

/**
 * A host's social media accounts (plans/106-sign-in-only.md): an account is connected by signing in at its network,
 * and in no other way.
 *
 * The sentences themselves stand in the areas "accounts" and "accounts-terms" now (src/lib/home/accounts-words.ts,
 * ./accounts-terms.ts; plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3e), and every screen reads
 * them there, in the reader's language. This is the same list in English, word for word, under the names it had:
 * the check scripts read it, and so does what has not been moved yet.
 */
export const ACCOUNT_WORDS = {
  title: ACCOUNTS_WORDS.title,
  /** Said in place of the buttons while none of the three sign-ins is set up. */
  none: ACCOUNTS_WORDS.none,
  /** The one line of the phone apps' screen, where there is no button: connecting is done on the website. */
  introApp: say(ACCOUNTS_WORDS.introApp, { app: APP_NAME }, "en"),
  confirmed: ACCOUNTS_WORDS.confirmed,
  confirmedNotShown: ACCOUNTS_WORDS.confirmedNotShown,
  onWebsiteOnly: say(ACCOUNTS_WORDS.onWebsiteOnly, { app: APP_NAME }, "en"),
  confirmedByHand: ACCOUNTS_WORDS.confirmedByHand,
  /**
   * The button that takes a connected account away again, for a host and for anyone else
   * (plans/137-disconnect-an-account.md). "Unlink" is the founder's word (16 December 2026); it read "Disconnect"
   * for a few hours, and "Remove" before. (The key keeps its old name: the apps look for it.) The word itself is
   * the Account page's, which says it beside a connected calendar: a sentence stands once.
   */
  remove: ACCOUNT_PAGE_WORDS.calendarUnlink,
  /** What the phone app asks before it does so, naming the network: "Unlink Instagram?". */
  disconnectAsk: (network: string) => say(ACCOUNTS_WORDS.unlinkAsk, { network }, "en"),
  photoWentToo: ACCOUNTS_WORDS.photoWentToo,
  asHeading: ACCOUNTS_WORDS.asHeading,
  isHeading: ACCOUNTS_WORDS.isHeading,
  headingChanged: ACCOUNTS_WORDS.headingChanged,
  onePer: ACCOUNTS_WORDS.onePer,
  removed: ACCOUNTS_WORDS.removed,
  /** The website's three buttons, and the lines under each. */
  connectYouTube: say(ACCOUNTS_WORDS.connect, { network: "YouTube" }, "en"),
  connectYouTubeWords: say(ACCOUNTS_TERMS.youtube, { app: APP_NAME }, "en"),
  connectTikTok: say(ACCOUNTS_WORDS.connect, { network: "TikTok" }, "en"),
  connectTikTokWords: ACCOUNTS_TERMS.tiktok,
  connectInstagram: say(ACCOUNTS_WORDS.connect, { network: "Instagram" }, "en"),
  connectInstagramWords: ACCOUNTS_TERMS.instagram,
  instagramKind: ACCOUNTS_TERMS.instagramKind,
  // Not about her accounts: a step that needs a host profile refuses with it (changing her country, starting a
  // move). An English copy of the sentence every step of the Hosting page shares (the area "hosting-refusals").
  needsProfile: HOSTING_REFUSALS.noProfile,
} as const;
