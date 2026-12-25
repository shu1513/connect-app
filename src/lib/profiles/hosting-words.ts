/**
 * The words of the Hosting page that the website and the phone app both say
 * (plans/45-phone-apps/14-becoming-a-host.md, section 3 of the code-level plan): the list
 * "Getting started", the box at the top for a host who still owes an answer, "business or
 * private", where a profile stands, and the sentence each step answers with.
 *
 * One file, so that the two can never drift apart. Plain words with no database, pinned by a
 * test. Nothing here is about a project, a contribution, a diary or a tip.
 */

import { inSentence, SIX_NAMES_OR } from "./countries";
import { APP_NAME } from "@/lib/home/app-name";
import { HOSTING_FRAME_WORDS, startPlan, withoutStretches, type StartFacts, type StartKey } from "@/lib/home/hosting-frame-words";
import { partsOf, say } from "@/lib/home/say";
import { HOST_TERMS, hostBoxSaid } from "./host-terms-words";
import { MIN_PRICE_PER_15_CENTS } from "@/lib/payments/pricing";

/** The lowest price as the form says it: "$1", or "$1.50" when it is not a whole number of dollars. */
const LOWEST = `$${MIN_PRICE_PER_15_CENTS % 100 === 0 ? MIN_PRICE_PER_15_CENTS / 100 : (MIN_PRICE_PER_15_CENTS / 100).toFixed(2)}`;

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
  handleHint: "3 to 30 letters, numbers and underscores. Choose carefully: only support can change it later.",
  countryHint:
    "For now, hosts can only be paid in these countries. Choose carefully: your payout account is opened for this country. Until your first request or booking you can change it at once; after that a change needs a new payout account at Stripe. Outside the United States: your price and your earnings are in US dollars, and Stripe pays you in your own money at its exchange rate of that moment.",
  languagesNone: "You have not chosen your languages yet. Tick the ones you can hold a call in, so people know they can talk with you.",
  priceLabel: `Price per 15 minutes, in US dollars (at least ${LOWEST})`,
  freeNoMore: `You can no longer set a price of zero. Saving this form sets your price for new requests to at least ${LOWEST} per 15 minutes. Requests and calls already made keep their price.`,
  hide: "Hide my profile (calls already booked still happen)",
  stopHiding: "Stop hiding my profile",

  // Where a profile stands. English copies (the area "hosting").
  pending: FRAME.pending,
  declined: FRAME.declined,
  suspended: FRAME.suspended,
  approvedHidden: FRAME.approvedHidden,
  approvedPublic: FRAME.approvedPublic,

  // What each step answers with.
  // English copies (the area "hosting").
  applied: FRAME.applied,
  appliedLive: FRAME.appliedLive,
  saved: "Your host profile was saved.",
  // An English copy (the area "hosting").
  boxSaved: FRAME.boxSaved,
  nowHidden: "Your profile is now hidden. Calls already booked still happen.",
  nowShown: "Your profile is no longer hidden.",
  cancelRuleChoose: "Choose one of the listed cancelling rules.",
  cancelRuleSaved: "Your cancelling rule was saved. It applies to calls created from now on.",
  verifiedOn: "Saved. From now on, only people who have confirmed their ID can ask you for a call.",
  verifiedOff: "Saved. Anyone can ask you for a call again.",
  wentWrong: "Something went wrong. Nothing was changed. Please try again.",

  // The two rules a host sets.
  // Short (the founder, 21 December 2026). What a late cancelling costs the customer stays: she chooses a money rule here.
  cancelTitle: "Customers can cancel for free",
  cancelIntro: "After that they pay the full booked price. You can refund them.",
  cancelSave: "Save rule",
  verifiedTitle: "Who can ask me for a call",
  verifiedLabel: "Only people who have confirmed their ID can ask me for a call.",
  verifiedHint: "Stripe checks a photo ID and a selfie. You see only the result. Requests already waiting stay.",
  verifiedFree: " Your calls are free, so everyone who asks already has to confirm their ID.",
  // An English copy (the area "hosting"), as the phone apps say it: without the website's link.
  paused: withoutStretches(FRAME.paused, ["why"]),

  // Said by the phone app only (plans/45-phone-apps/14-becoming-a-host.md).
  // English copies (the area "hosting").
  reasonElsewhere: FRAME.reasonElsewhere,
  onWebsite: english(FRAME.onWebsite),
  payoutsLastKnown: english(FRAME.payoutsLastKnown),
  /**
   * The beginning of the sentence beside the tick, for copies of the phone app from before plans/171, piece 3c,
   * which put the documents' names after it themselves. A copy since then is sent the whole sentence
   * (`HOST_TERMS.tickOne`).
   */
  agreementTick: "I have read and accept the",
  /**
   * Under the list of countries of someone who was given a guess (country-guess.ts). True whatever she chooses
   * afterwards: the website keeps it there, the app takes it away once she has chosen another country.
   */
  countryGuessed: "We guessed your country from your device's time zone or your network. Please check that the country shown is the one you live in.",
  handleForGood: "Your handle cannot be changed later. Your country can be changed at once only until your first request or booking; after that a change needs a new payout account at Stripe.",
  // What the website's form itself will not let a person send.
  handleAsTyped: "A handle is 3 to 30 letters, numbers and underscores.",
  needsYesOrNo: "Something was missing. Nothing was changed. Please try again.",
} as const;

/**
 * A host changes her country herself while nobody has asked her for a call or paid her
 * (plans/83-a-host-changes-her-country.md, part 1). On the website and, through the app's door, in the phone apps.
 */
export const COUNTRY_WORDS = {
  basedIn: "Based in:",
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

/** The cancelling rule's choices, in words. */
export const CANCEL_RULE_LABEL: Record<number, string> = {
  0: "Any time before the start (our default)",
  60: "Until 1 hour before the start",
  720: "Until 12 hours before the start",
  1440: "Until 24 hours before the start",
};

/** Only a host the founder gave a higher top price than everyone's is told about it (plans/48). */
export const topPriceWords = (amount: string) => `Your price can be up to ${amount} per 15 minutes.`;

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
 * and in no other way. These are the sentences of the website's section and of the app's screen.
 */
export const ACCOUNT_WORDS = {
  title: "My social media accounts",
  /** Said in place of the buttons while none of the three sign-ins is set up. */
  none: "Connecting an account is not possible at the moment. Please try again later, or write to us.",
  /**
   * The one line of the phone apps' screen, where there is no button: connecting is done on the website. (It was the
   * whole paragraph above with four more lines under it; the founder, 16 December 2026: "this is way too much text".)
   */
  introApp: `You connect an account on ${APP_NAME}'s website, under "Hosting".`,
  confirmed: "Confirmed. It is shown on your page.",
  /** A YouTube channel with no public video (plans/136-host-intro-video.md, rule 12). It still counts for her page being live. */
  confirmedNotShown: "Confirmed. Shown on your page once the channel has a public video.",
  /** What an older phone app shows on its card for adding an account, which no longer adds one. */
  onWebsiteOnly: `An account is connected on ${APP_NAME}'s website, under "Hosting", by signing in at the network. Nothing is typed here any more.`,
  /** An account from the days of the code that a person at Connect confirmed by reading it: shown, and it does not count (plans/62, decision 25). */
  confirmedByHand: "Confirmed. It is shown on your page. It does not count toward your page going live: for that, connect an Instagram, TikTok or YouTube account by signing in.",
  /**
   * The button that takes a connected account away again, for a host and for anyone else
   * (plans/137-disconnect-an-account.md). "Unlink" is the founder's word (16 December 2026); it read "Disconnect"
   * for a few hours, and "Remove" before. (The key keeps its old name: the apps look for it.)
   */
  remove: "Unlink",
  /** What the phone app asks before it does so, naming the network: "Unlink Instagram?". */
  disconnectAsk: (network: string) => `Unlink ${network}?`,
  /** Said to someone with no host profile whose photo came from the account that is now gone (plans/29). */
  photoWentToo: "Your photo came from that account, so it was removed too.",
  /** Only for a host with two or more accounts (plans/62-stand-in-hosts.md, "Heading choice"). */
  asHeading: "Use as my heading",
  isHeading: "This account is your heading: it stands under your name wherever people find or book you, and first on your page.",
  headingChanged: "Done. That account is now your heading.",
  onePer: "Connecting another account of the same network replaces the old one.",
  removed: "That account is no longer on your profile.",
  /** The website's three buttons, and the lines under each. */
  connectYouTube: "Connect my YouTube",
  connectYouTubeWords:
    `You sign in at Google and allow ${APP_NAME} to see your YouTube account, and your channel is confirmed at once. Google's screen says we can "view your YouTube account"; we read which channel is yours, its number and its @name, and nothing else. We cannot post, change or delete anything, and we never see your password.`,
  connectTikTok: "Connect my TikTok",
  connectTikTokWords: "You sign in at TikTok, and your account is confirmed at once. We never see your TikTok password.",
  connectInstagram: "Connect my Instagram",
  connectInstagramWords:
    "You sign in at Meta and share the account with us. On Meta's first screen you can choose \"Continue with Instagram\" and use your Instagram name and password: you need no Facebook account and no Facebook Page. Meta will then ask you to pick a business portfolio and the account to share; share only the one for your page. Meta's screen says we can \"access profile and posts\"; we read the account's number and name and nothing else. We never see your password.",
  /** Meta's rule, and the way round it: said under the Instagram button, on the website. */
  instagramKind:
    "Instagram lets only Creator and Business accounts sign in to other services. If yours is a personal account, you can switch it for free in about a minute: in the Instagram app, open your settings, then \"Account type and tools\", then \"Switch to professional account\", and choose \"Creator\". You keep your followers, your posts and your name.",
  needsProfile: "You do not have a host profile yet.",
} as const;
