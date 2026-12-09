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

export const HOSTING_WORDS = {
  startTitle: "Getting started",
  startIntro: "People can ask you for a call once these steps are done. Confirming who you are can wait until your first request.",

  // "Business or private" (plans/46, decision 10).
  sellerQuestion: "Do you offer calls as a business, or as a private person?",
  sellerPrivate: "As a private person",
  sellerBusiness: "As a business (it is part of your work or trade, or you do it regularly to earn money)",
  sellerHint: "Your page shows this. In some countries a customer has more rights when buying from a business.",

  // The forms.
  applyIntro: "Fill this in to become a host. Your page goes live by itself once you have proven one Instagram, TikTok or YouTube account. Nobody at Connect has to approve it. Before you accept your first call, you confirm who you are with a photo of your ID and a selfie.",
  handleHint: "3 to 30 letters, numbers and underscores. Choose carefully: only support can change it later.",
  countryHint:
    "For now, hosts can only be paid in these countries. Choose carefully: your payout account is opened for this country. Until your first request or booking you can change it at once; after that a change needs a new payout account at Stripe. Outside the United States: your price and your earnings are in US dollars, and Stripe pays you in your own money at its exchange rate of that moment.",
  displayNameHint: "Your name on calls. On your page it is shown below your confirmed account.",
  languagesNone: "You have not chosen your languages yet. Tick the ones you can hold a call in, so people know they can talk with you.",
  priceLabel: "Price per 15 minutes, in US dollars (at least $5)",
  freeNoMore: "You can no longer set a price of zero. Saving this form sets your price for new requests to at least $5 per 15 minutes. Requests and calls already made keep their price.",
  hide: "Hide my profile (calls already booked still happen)",
  stopHiding: "Stop hiding my profile",

  // Where a profile stands.
  pending: "Your page is not public yet. It goes live by itself once you have proven one Instagram, TikTok or YouTube account.",
  // A declined page stays declined until staff change it: an edit no longer sends it back for another look (plans/62-stand-in-hosts.md, decision 26).
  declined: "Your profile was not approved and is not public. Contact support if you think this is a mistake.",
  suspended: "Your profile has been suspended and is not public. Contact support if you think this is a mistake.",
  approvedHidden: "Your page is ready, but hidden by you. Nobody can find it.",
  approvedPublic: "Your page is public:",

  // What each step answers with.
  applied: "Your host profile is saved. Your page goes live by itself once you have proven one Instagram, TikTok or YouTube account.",
  saved: "Your host profile was saved.",
  boxSaved: "Thank you. That is saved.",
  nowHidden: "Your profile is now hidden. Calls already booked still happen.",
  nowShown: "Your profile is no longer hidden.",
  cancelRuleChoose: "Choose one of the listed cancelling rules.",
  cancelRuleSaved: "Your cancelling rule was saved. It applies to calls created from now on.",
  verifiedOn: "Saved. From now on, only people who have confirmed their ID can ask you for a call.",
  verifiedOff: "Saved. Anyone can ask you for a call again.",
  wentWrong: "Something went wrong. Nothing was changed. Please try again.",

  // The two rules a host sets.
  cancelTitle: "Your cancelling rule",
  cancelIntro:
    "How long before the start can a customer cancel for free? After that, cancelling costs them the full booked price, and you can still choose to refund them. You can always cancel your own calls for free before they start.",
  cancelSave: "Save rule",
  verifiedTitle: "Who can ask you for a call",
  verifiedLabel: "Only people who have confirmed their ID can ask me for a call.",
  verifiedHint:
    "We check a photo ID and a matching selfie through Stripe. You see only that the check was passed (\"ID confirmed\" next to the person's name), never the ID or the name on it. Fewer people may ask you for calls. Requests already waiting stay; you can decline them.",
  verifiedFree: " Your calls are free, so everyone who asks already has to confirm their ID.",
  paused: "Your account is paused, so nobody can ask you for a call at the moment, whatever is set up below.",

  // Said by the phone app only (plans/45-phone-apps/14-becoming-a-host.md).
  /** In place of what a person at Connect typed when a profile was declined or suspended (decision 6a). */
  reasonElsewhere: "The reason is in the email we sent you, and on the website.",
  /** For a step whose screen the app does not have yet. */
  onWebsite: "This is done on Connect's website for now, under \"Hosting\".",
  payoutsLastKnown: "This shows what Connect last knew about your payout account.",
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
  hint: "You can change this at once because you have not been paid through Connect yet. If you have started payout setup, it starts again from the beginning for the new country.",
  label: "The country you are based in",
  choose: "Choose your country",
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
  label: "The country you live in now",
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
  payoutsFirstHint: `Connect holds earnings for you, or a payment to you is on its way. Before you can change to ${SIX_NAMES_OR}, set up payouts for the country you are in now.`,
  payoutsFirst: `Connect holds earnings for you, or a payment to you is on its way. Before you can change to ${SIX_NAMES_OR}, set up payouts for the country you are in now. Nothing was changed.`,
  waiting: "Stripe has not finished checking your new payout account. Nothing has changed yet. Look at this page again later, or continue at Stripe if it still needs something from you.",
  notChecked: "We could not ask Stripe about your new payout account just now. Nothing has changed. Please try again in a minute.",
  notStarted: "Stripe's form could not be opened just now. Please try again.",
  switchedSubject: "Your country on Connect has changed",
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
      : "From now on Connect holds your earnings and sends them to your new payout account when you collect them.";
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
 * The box at the top of the Hosting page, for a host who must still accept the Host Agreement or
 * say "business or private". The words follow what is missing: a host who has said business or
 * private is only asked for the agreement, as "a new version" if she accepted an earlier one, and
 * as the one thing missing if not.
 *
 * `notice`: she passed the identity check under an earlier Identity Check Notice, and accepts the one in effect
 * with the same tick (plans/62-stand-in-hosts.md, decision 19). "only": nothing else is owed.
 */
export function hostBoxWords(owed: { agreementOnly: boolean; acceptedBefore: boolean; notice?: "also" | "only" }): { title: string; text: string } {
  if (owed.notice === "only") return { title: "The Identity Check Notice has a new version", text: `${HOST_BOX_NOTICE} Please read the new version and accept it below. Your answer about how you offer calls is kept; you can change it here.` };
  const words = hostBoxWordsWithoutNotice(owed);
  return owed.notice === "also" ? { title: words.title, text: `${words.text} The Identity Check Notice has a new version too. ${HOST_BOX_NOTICE} The one tick below accepts both.` } : words;
}
/** What is new in the notice, for a host who passed the check before it. */
export const HOST_BOX_NOTICE = "It says that our team may look at your ID picture at Stripe when a customer reports that someone else took one of your calls.";
function hostBoxWordsWithoutNotice(owed: { agreementOnly: boolean; acceptedBefore: boolean }): { title: string; text: string } {
  if (!owed.agreementOnly) return { title: "Two things we need from you", text: "Hosts on Connect accept the Host Agreement and say how they offer their calls. Please answer both below." };
  return owed.acceptedBefore
    ? { title: "The Host Agreement has a new version", text: "Please read the new version and accept it below. Your answer about how you offer calls is kept; you can change it here." }
    : { title: "One thing we need from you", text: "Hosts on Connect accept the Host Agreement. Please read it and accept it below. Your answer about how you offer calls is kept; you can change it here." };
}

/** What "Getting started" is worked out from. All of it is already stored. */
export type StartFacts = {
  /** null: no profile yet. */
  status: string | null;
  identityPassed: boolean;
  /**
   * One account that counts is confirmed: an Instagram, TikTok or YouTube account, confirmed automatically
   * (`countsForLive` in profiles.ts). An X account, or one a person at Connect confirmed, is an extra and does not count.
   */
  proven: boolean;
  /** Her account is paused: the one thing besides the proven account that keeps a page from going live. */
  paused?: boolean;
  /** Her ID check gave an age under 18 and she has not passed one: her page is not shown. */
  underage?: boolean;
  /** Her price is above zero, so she needs a payout account. */
  paid: boolean;
  payoutsReady: boolean;
  hasHours: boolean;
};

/** Which step a line is, for whoever draws it: the website links to its own places, the app to its screens. */
export type StartStep = { key: "profile" | "identity" | "account" | "approval" | "payouts" | "calendar"; done: boolean; text: string; note?: string; go?: string };

/**
 * "Getting started": what a new host has to do before her first call, in order.
 *
 * No person approves a page (plans/62-stand-in-hosts.md, decisions 24 and 27): it goes live once one account is
 * proven, and the third line says so. Its key stays "approval", which the phone app already knows. The identity
 * check comes after that (plans/82-id-check-before-the-first-call.md): her page may be live and people may ask
 * her before it, and she needs it to accept a call.
 */
export function gettingStarted(facts: StartFacts): StartStep[] {
  const has = facts.status !== null;
  const approvalNote = !has
    ? "This happens by itself after steps 1 and 2."
    : facts.status === "pending"
      ? facts.underage
        ? "Your page is not shown, because your ID check gave an age under 18. Contact support if that is wrong."
        : facts.proven
        ? facts.paused
          ? "Step 2 is done. Your page goes live when your account is no longer paused."
          : "Step 2 is done. If your page is not live in a few minutes, contact support."
        : "It goes live by itself once you have proven one Instagram, TikTok or YouTube account (step 2)."
      : facts.status === "declined"
        ? "Your page was not approved. Contact support if you think this is a mistake."
        : facts.status === "suspended"
          ? "Your page is suspended. Contact support if you think this is a mistake."
          : undefined;
  return [
    { key: "profile", done: has, text: "Fill in your profile.", go: "Your host profile" },
    { key: "account", done: facts.proven, text: "Prove one Instagram, TikTok or YouTube account.", ...(has ? { go: "Your social media accounts" } : { note: "You can do this once your profile is sent (step 1)." }) },
    { key: "approval", done: facts.status === "approved", text: "Your page goes live.", note: approvalNote },
    { key: "identity", done: facts.identityPassed, text: "Confirm who you are, with a photo of your ID and a selfie. You need this to accept a call.", go: "Start the check", note: "You can do it now, so you can accept your first request right away." },
    ...(facts.paid ? [{ key: "payouts" as const, done: facts.payoutsReady, text: "Set up payouts, so you can be paid for calls.", go: "Getting paid" }] : []),
    { key: "calendar", done: facts.hasHours, text: "Set up your calendar: your time zone, the call lengths you offer, and your hours.", go: "Available hours" },
  ];
}

/**
 * A host's social media accounts typed by hand (second piece of plans/45-phone-apps/14): what the
 * website's forms answer with, and the app's sentences for where an account stands. The
 * website's page writes the same sentences with the code set apart in its own letters; a test
 * holds the two together.
 */
export const placeOf = (network: string) => (network === "youtube" ? "that channel's description" : "that account's bio");

export const ACCOUNT_WORDS = {
  title: "Your social media accounts",
  intro:
    "People find you by these names, and one of them shows us that you run that account. Your page needs at least one Instagram, TikTok or YouTube account that we could confirm automatically before it can go live. An X account, or any account we have to look at ourselves, is shown on your page too, but does not count for that. Add an account, put the code we give you in that account's bio (on YouTube, the channel's description), and press the button next to it. Where we can, the account is confirmed at once; otherwise we look ourselves. Only confirmed accounts are shown on your page.",
  confirmedBySignIn: "Confirmed. It is shown on your page.",
  confirmed: "Confirmed. It is shown on your page. You can remove the code from the bio.",
  /** Confirmed by a person at Connect who read the code (X always): shown on the page, an extra that does not count for going live. */
  confirmedByHand: "Confirmed. It is shown on your page. You can remove the code from the bio. It does not count toward your page going live: for that, confirm an Instagram, TikTok or YouTube account.",
  expired: "The code has run out. Add the account again to get a new one.",
  creatorOnly: " This works for Creator and Business accounts.",
  checkNow: "Check now",
  doneIt: "I've done it",
  remove: "Remove",
  /** Only for a host with two or more accounts that count (plans/62-stand-in-hosts.md, "Heading choice"). */
  asHeading: "Use as my heading",
  isHeading: "This account is your heading: the big line people see on your page and wherever they find or book you.",
  headingChanged: "Done. That account is now your heading.",
  network: "Network",
  name: "Account name",
  add: "Add",
  onePer: "One account per network. Adding a different name replaces the old one.",
  removed: "That account is no longer on your profile.",
  tryLater: "We could not check right now. Please try again in a few minutes.",
  // Said by the phone app only, where the website has a button that leads to TikTok or Meta (part 14b brings those).
  tiktokOnWebsite: "A TikTok account is confirmed by signing in at TikTok. That is done on Connect's website for now, under \"Hosting\".",
  youtubeOnWebsite: "A YouTube channel is confirmed by signing in at Google. That is done on Connect's website for now, under \"Hosting\".",
  /** The website's button for a YouTube channel (plans/104-connect-your-youtube.md), and the lines under it. */
  connectYouTube: "Connect your YouTube",
  connectYouTubeWords:
    "For YouTube there is no code: you sign in at Google and allow Connect to see your YouTube account, and your channel is confirmed at once. Google's screen says we can \"view your YouTube account\"; we read which channel is yours, its number and its @name, and nothing else. We cannot post, change or delete anything, and we never see your password.",
  instagramOnWebsite: "You can also confirm it by signing in at Meta, on Connect's website for now.",
  /** The same, for a host who has not typed an Instagram name in: where that other way is. */
  instagramElsewhere: "An Instagram account can also be confirmed without a code, by signing in at Meta. That is done on Connect's website for now, under \"Hosting\".",
  needsProfile: "You do not have a host profile yet.",
  nameAsTyped: "Type the account's name, in at most 200 characters.",
} as const;

/** After "Add": what to do with the code. */
export const accountAdded = (network: string, automatic: boolean) => `Added. Now put the code shown below in ${network === "youtube" ? "that channel's description" : "that account's bio"}, then press "${automatic ? ACCOUNT_WORDS.checkNow : ACCOUNT_WORDS.doneIt}".`;

/** After "Check now" or "I've done it": what became of it. */
export function accountReadyWords(outcome: string, network: string, nameKey: string): string {
  const words: Record<string, string> = {
    waiting: `Thank you. We will look at the account and confirm it. Keep the code in ${network === "youtube" ? "the channel's description" : "the bio"} until then.`,
    confirmed: "Account confirmed. You can remove the code.",
    not_found: `We looked at @${nameKey} and did not find the code. Save it, wait a minute, and press Check now again.`,
    no_account: `We could not read @${nameKey}. Check the name.${network === "instagram" ? " On Instagram it must be a Creator or Business account, which is free to switch to in Instagram's settings." : ""}`,
    unavailable: ACCOUNT_WORDS.tryLater,
    busy: "Many people are checking right now. Please try again in a little while.",
    too_soon: "Please wait a moment before checking again.",
    limit: "You have checked many times. Please try again in an hour.",
    gone: "This check made no change. Look at the account below to see where it stands.",
    taken: "That account is already confirmed for another host. If it is yours, write to us.",
  };
  return words[outcome] ?? ACCOUNT_WORDS.tryLater;
}

/** Where an account that waits for Connect's own look stands, and where one that still needs its code does. */
/** The introduction, without its words about a code on YouTube while a YouTube channel is proven by signing in. */
const CODE_ON_YOUTUBE = " (on YouTube, the channel's description)";
export const accountIntro = (youtubeBySignIn: boolean): string => (youtubeBySignIn ? ACCOUNT_WORDS.intro.replace(CODE_ON_YOUTUBE, "") : ACCOUNT_WORDS.intro);

export const accountWaiting = (code: string, network: string) => `Waiting for us to check. Keep ${code} in ${placeOf(network)} until it is confirmed.`;
export const accountPutCode = (network: string) => `Put this code anywhere in ${placeOf(network)}:`;
export const ACCOUNT_CODE_UNTIL = "The code works until";
