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
import { MIN_PRICE_PER_15_CENTS } from "@/lib/payments/pricing";

/** The lowest price as the form says it: "$1", or "$1.50" when it is not a whole number of dollars. */
const LOWEST = `$${MIN_PRICE_PER_15_CENTS % 100 === 0 ? MIN_PRICE_PER_15_CENTS / 100 : (MIN_PRICE_PER_15_CENTS / 100).toFixed(2)}`;

export const HOSTING_WORDS = {
  startTitle: "Getting started",
  startIntro: "People can ask you for a call once these steps are done. Confirming who you are can wait until your first request.",

  // "Business or private" (plans/46, decision 10).
  sellerQuestion: "Do you offer calls as a business, or as a private person?",
  sellerPrivate: "As a private person",
  sellerBusiness: "As a business (it is part of your work or trade, or you do it regularly to earn money)",
  sellerHint: "People can see this where they ask you for a call. In some countries a customer has more rights when buying from a business.",

  // The forms.
  applyIntro: `Fill this in to become a host. Your page goes live by itself once you have proven one Instagram, TikTok or YouTube account. Nobody at ${APP_NAME} has to approve it. Before you accept your first call, you confirm who you are with a photo of your ID and a selfie.`,
  /**
   * Added to the sentence above for someone who connected an account as a customer, for their photo
   * (plans/129-customers-connect-accounts.md): until now it was shown to nobody, and a host's accounts are public.
   */
  applyConnected: "The accounts you have connected and your photo will be shown on your page.",
  handleHint: "3 to 30 letters, numbers and underscores. Choose carefully: only support can change it later.",
  countryHint:
    "For now, hosts can only be paid in these countries. Choose carefully: your payout account is opened for this country. Until your first request or booking you can change it at once; after that a change needs a new payout account at Stripe. Outside the United States: your price and your earnings are in US dollars, and Stripe pays you in your own money at its exchange rate of that moment.",
  displayNameHint: "Your name on calls. On your page it is shown below your confirmed account.",
  languagesNone: "You have not chosen your languages yet. Tick the ones you can hold a call in, so people know they can talk with you.",
  priceLabel: `Price per 15 minutes, in US dollars (at least ${LOWEST})`,
  freeNoMore: `You can no longer set a price of zero. Saving this form sets your price for new requests to at least ${LOWEST} per 15 minutes. Requests and calls already made keep their price.`,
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
  /** In place of the sentence above for someone who had connected an account before: their page is live already. */
  appliedLive: "Your host profile is saved.",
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
  onWebsite: `This is done on ${APP_NAME}'s website for now, under "Hosting".`,
  payoutsLastKnown: `This shows what ${APP_NAME} last knew about your payout account.`,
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
  if (!owed.agreementOnly) return { title: "Two things we need from you", text: `Hosts on ${APP_NAME} accept the Host Agreement and say how they offer their calls. Please answer both below.` };
  return owed.acceptedBefore
    ? { title: "The Host Agreement has a new version", text: "Please read the new version and accept it below. Your answer about how you offer calls is kept; you can change it here." }
    : { title: "One thing we need from you", text: `Hosts on ${APP_NAME} accept the Host Agreement. Please read it and accept it below. Your answer about how you offer calls is kept; you can change it here.` };
}

/** What "Getting started" is worked out from. All of it is already stored. */
export type StartFacts = {
  /** null: no profile yet. */
  status: string | null;
  identityPassed: boolean;
  /**
   * One account is confirmed: an Instagram, TikTok or YouTube account, by signing in there (`countsForLive` in profiles.ts).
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
 * A host's social media accounts (plans/106-sign-in-only.md): an account is connected by signing in at its network,
 * and in no other way. These are the sentences of the website's section and of the app's screen.
 */
export const ACCOUNT_WORDS = {
  title: "Your social media accounts",
  intro:
    "People find you by these names, and each one shows that you run that account. You connect an account by signing in at Instagram, TikTok or YouTube with a button below: there is nothing to type and nothing to paste, and we never see your password. Your page needs at least one connected account before it can go live. Connected accounts are shown on your page.",
  /** Said in place of the buttons while none of the three sign-ins is set up. */
  none: "Connecting an account is not possible at the moment. Please try again later, or write to us.",
  /** The same sentences for the phone apps, where there is no button: connecting is done on the website. */
  introApp:
    `People find you by these names, and each one shows that you run that account. You connect an account on ${APP_NAME}'s website, under "Hosting", by signing in at Instagram, TikTok or YouTube: there is nothing to type and nothing to paste, and we never see your password. Your page needs at least one connected account before it can go live. Connected accounts are shown on your page.`,
  confirmed: "Confirmed. It is shown on your page.",
  /** A YouTube channel with no public video (plans/136-host-intro-video.md, rule 12). It still counts for her page being live. */
  confirmedNotShown: "Confirmed. Shown on your page once the channel has a public video.",
  /** What an older phone app shows on its card for adding an account, which no longer adds one. */
  onWebsiteOnly: `An account is connected on ${APP_NAME}'s website, under "Hosting", by signing in at the network. Nothing is typed here any more.`,
  /** An account from the days of the code that a person at Connect confirmed by reading it: shown, and it does not count (plans/62, decision 25). */
  confirmedByHand: "Confirmed. It is shown on your page. It does not count toward your page going live: for that, connect an Instagram, TikTok or YouTube account by signing in.",
  /**
   * The button that takes a connected account away again, for a host and for anyone else
   * (plans/137-disconnect-an-account.md): the opposite of "Connect your …". (The key keeps its old name: the apps look for it.)
   */
  remove: "Disconnect",
  /** What the phone app asks before it does so, naming the network: "Disconnect Instagram?". */
  disconnectAsk: (network: string) => `Disconnect ${network}?`,
  /** Said to someone with no host profile whose photo came from the account that is now gone (plans/29). */
  photoWentToo: "Your photo came from that account, so it was removed too.",
  /** Only for a host with two or more accounts (plans/62-stand-in-hosts.md, "Heading choice"). */
  asHeading: "Use as my heading",
  isHeading: "This account is your heading: it stands under your name wherever people find or book you, and first on your page.",
  headingChanged: "Done. That account is now your heading.",
  onePer: "One account per network. Connecting a different account of the same network replaces the old one.",
  removed: "That account is no longer on your profile.",
  /** The website's three buttons, and the lines under each. */
  connectYouTube: "Connect your YouTube",
  connectYouTubeWords:
    `You sign in at Google and allow ${APP_NAME} to see your YouTube account, and your channel is confirmed at once. Google's screen says we can "view your YouTube account"; we read which channel is yours, its number and its @name, and nothing else. We cannot post, change or delete anything, and we never see your password.`,
  connectTikTok: "Connect your TikTok",
  connectTikTokWords: "You sign in at TikTok, and your account is confirmed at once. We never see your TikTok password.",
  connectInstagram: "Connect your Instagram",
  connectInstagramWords:
    "You sign in at Meta and share the account with us. On Meta's first screen you can choose \"Continue with Instagram\" and use your Instagram name and password: you need no Facebook account and no Facebook Page. Meta will then ask you to pick a business portfolio and the account to share; share only the one for your page. Meta's screen says we can \"access profile and posts\"; we read the account's number and name and nothing else. We never see your password.",
  /** Meta's rule, and the way round it: said under the Instagram button, and by the app. */
  instagramKind:
    "Instagram lets only Creator and Business accounts sign in to other services. If yours is a personal account, you can switch it for free in about a minute: in the Instagram app, open your settings, then \"Account type and tools\", then \"Switch to professional account\", and choose \"Creator\". You keep your followers, your posts and your name.",
  // Said by the phone app, where the website has a button that leads to the network (part 14b brings those).
  tiktokOnWebsite: `A TikTok account is confirmed by signing in at TikTok. That is done on ${APP_NAME}'s website for now, under "Hosting".`,
  youtubeOnWebsite: `A YouTube channel is confirmed by signing in at Google. That is done on ${APP_NAME}'s website for now, under "Hosting".`,
  instagramOnWebsite: `An Instagram account is confirmed by signing in at Meta. That is done on ${APP_NAME}'s website for now, under "Hosting".`,
  needsProfile: "You do not have a host profile yet.",
} as const;
