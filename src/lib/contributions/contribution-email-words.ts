/**
 * The emails about a contribution to a host's project and about a tip, as sentences
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5i): what the person who gave is written
 * when a monthly contribution begins, when money is held, when a payment fails, when a hold is let go, when money
 * is paid back, when a contribution pauses, carries on or ends, and when a project ends; and what the host is
 * written when someone contributes or sends a tip, and when a monthly contribution to her project ends.
 *
 * Two areas:
 *
 *   "contribution-email"         what names the thing that happened and leads somewhere: most subjects, the news
 *                                itself ("Sam contributes $5.00 to your project …"), why something ended, and the
 *                                line over a link.
 *   "contribution-email-terms"   every sentence that tells a person about their money or their rights: what is
 *                                held, taken, charged, paid back or owed, and when; until when a payment can be
 *                                cancelled and how a contribution is stopped; what a contribution or a tip is and
 *                                does not buy; what a pause or an end does to money. An area of its own, so that a
 *                                round of translating can leave it out until a lawyer has read it. Which wording
 *                                counts when such a notice is sent in a translation is a question for the lawyer
 *                                (docs/for-the-lawyer.md, section 116).
 *
 * **Only the website's server and the always-on helper say these.** The phone stores allow no contribution, no tip
 * and no project in the apps: this file lives beside the contribution's rules and not in src/lib/home (the folder
 * the apps' bundler reads), the apps carry neither area, and no file of the door for the phone apps reads them
 * (./emails.test.ts holds all three).
 *
 * An entry is ONE sentence. The sentences of a paragraph are put one after the other as the receiver's language
 * writes that (`row` of the area "call-now", src/lib/home/row-gap.ts); the paragraphs, the greeting and the last
 * lines are put together in ./contribution-email-texts.ts. Each sentence is the English the emails wrote before
 * it moved here, to the letter.
 *
 * Not here, because a sentence stands once: "Hi Sam," and the last lines (the area "email-frame"); seven of the
 * reasons a contribution or a payment ended and "No further month is held or taken." (the area "contribution":
 * its page says them too); "A payment fee of {fee} comes out of it, and {host} receives {reaches}." (the area
 * "tip-terms"); "Nothing was charged." (the area "member-terms": what became of a payment, as a membership's
 * receipt says it); the box of a monthly contribution (the area "contribution-terms"); and the names of the pages and
 * the button an email points to, which fill a blank: "My account" (the area "frame"), "Projects I support" (the
 * area "account-web") and "Stop contributing" (the area "contribution").
 *
 * What goes into a blank: a person's name ({host}: the host as others know her; {giver}: the person who gave), a
 * project's name, the app's name, an amount of money ("$5.00"; money reads the same in every language), a web
 * address ({url}), and a moment ({when}: "Tuesday, December 1 at 2:15 AM EST", written in the receiver's time zone
 * and in the language of the sentence it stands in).
 *
 * Sentences only. A plain file with nothing of the server in it.
 */
export const CONTRIBUTION_EMAIL = {
  // ---- Subjects.
  /** A contribution's money is held: the receipt. */
  holdSubject: "Your contribution to {host}'s project: {amount}",
  /** A tip's money is held: the receipt. */
  tipHoldSubject: "Your tip for {host}: {amount}",
  /** A monthly payment that the bank wants confirmed, and one that did not go through. */
  confirmSubject: "Your bank wants you to confirm your contribution to {host}'s project",
  failedSubject: "Your monthly contribution to {host}'s project did not go through",
  pausedSubject: "Your monthly contribution to {host}'s project is paused",
  carriesOnSubject: "Your monthly contribution to {host}'s project carries on",
  endedSubject: "Your monthly contribution to {host}'s project has ended",
  /** To the host. */
  endedHostSubject: 'A monthly contribution to "{project}" has ended',
  projectEndedSubject: '{host}\'s project "{project}" has ended',
  /** To the host. */
  newTipSubject: "{giver} sent you a tip of {amount}",
  newSubject: '{giver} contributes to "{project}"',

  /** In the blank {project}, for a contribution whose project cannot be read. */
  theirProject: "their project",

  // ---- A monthly contribution has begun.
  /** Over the box the person ticked. */
  ticked: "You ticked this box:",
  /** The box, word for word, between quotation marks. {box}: the sentence they agreed to. */
  boxQuoted: '"{box}"',
  /** After the way to stop it by hand. {url}: the contribution's own page. */
  orLink: "Or use this link: {url}",

  // ---- A monthly payment did not go through.
  bankConfirm: "Your bank wants you to confirm this month's {amount} for {host}'s project yourself.",
  notHeld: "This month's {amount} for {host}'s project could not be held on your card.",
  payHere: "You can pay here, with the same card or another: {url}",

  // ---- Why a held payment was let go, by the word the database keeps for it. ("You cancelled it." and "Your bank
  // let the hold go by itself." are the page's own, the area "contribution".)
  whyHostLetGo: "{host} let it go.",
  /** Also why a monthly contribution ended. */
  whyProjectEnded: "{host} ended the project.",
  whyNotInTime: "It could not be taken in time, so it was let go.",
  whySavedCard: "The card is one that is saved for something else on {app}, so it was not used.",
  /** The founder's switch is off: of a tip, and of a contribution. */
  whyTipsPaused: "Tips are paused at the moment.",
  whyContributionsPaused: "Contributions to this project are paused at the moment.",
  whyAccountPaused: "One of the two accounts was paused.",
  /** Any other way it was let go. */
  whyNoLonger: "It could no longer go ahead.",
  // ---- Why a monthly contribution ended, where the page says it in other words.
  whyCardGone: "The card you saved for it is no longer there.",

  // ---- The line over a link.
  /** After what became of a monthly contribution whose payment was let go. */
  stopHere: "You can stop it here: {url}",
  yourTip: "Your tip: {url}",
  yourContribution: "Your contribution: {url}",
  /** To the host: her own page "My project". */
  yourProject: "Your project: {url}",
  /** To the host: the results of the call the tip is for. */
  theCall: "The call: {url}",
  stopCarrying: "If you do not want it to carry on, stop it here: {url}",
  /** {account}: the name of the account page; {projects}: the name of its list of contributions. */
  contributionsOn: 'Your contributions are on "{account}", under "{projects}": {url}',

  // ---- A monthly contribution pauses, carries on, ends.
  paused: 'Your monthly contribution of {amount} to {host}\'s project "{project}" is paused, because one of the two accounts was paused.',
  wasPaused: 'Your monthly contribution of {amount} to {host}\'s project "{project}" was paused because one of the two accounts was paused.',
  pauseOver: "That pause is over, so your contribution carries on.",
  /** Why it ended follows, in the same paragraph. */
  ended: 'Your monthly contribution of {amount} to {host}\'s project "{project}" has ended.',
  /** To the host; one of the next three follows it. */
  endedHost: '{giver}\'s monthly contribution of {amount} to your project "{project}" has ended.',
  theyStopped: "They stopped it.",
  theirBankDisputed: "Their bank disputed one of its charges.",
  notMade: "Its payment could not be made.",

  // ---- A project has ended.
  projectEnded: '{host} has ended the project "{project}", which you contributed to.',
  diaryStays: "Its diary stays readable, marked as ended, and it takes no more contributions.",

  // ---- To the host: someone contributes, or sent a tip.
  /** {when}: the start of the call, in the host's time zone. */
  newTipCall: "{giver} sent you a tip of {amount} for your call on {when}.",
  /** The same for a tip whose call cannot be read. */
  newTip: "{giver} sent you a tip of {amount}.",
  newOnce: '{giver} contributes {amount} to your project "{project}".',
  newMonthly: '{giver} contributes {amount} every month to your project "{project}".',
} as const;
export type ContributionEmailWords = typeof CONTRIBUTION_EMAIL;

/**
 * The area "contribution-email-terms": see the top of this file. Every sentence here tells a person about their
 * money or their rights.
 */
export const CONTRIBUTION_EMAIL_TERMS = {
  // ---- Subjects that say what is charged, or that nothing was.
  agreedSubject: "Your monthly contribution to {host}'s project: {amount} a month",
  nothingChargedSubject: "Nothing was charged: your {amount} for {host}'s project",
  tipNothingChargedSubject: "Nothing was charged: your tip for {host}",
  refundSubject: "{amount} of your contribution to {host}'s project was paid back",
  tipRefundSubject: "{amount} of your tip for {host} was paid back",

  // ---- A monthly contribution has begun: under the box the person ticked.
  supports: 'Your contribution supports {host}\'s project "{project}".',
  noReward: "It does not buy a call or any promised reward, and it is not a donation to a charity.",
  beforeEachMonth: "Before each month's money is taken you get an email with the exact moment, and until that moment you can cancel that month's payment and pay nothing for it.",
  /** {account}: the name of the account page; {projects}: the name of its list of contributions; {stop}: the name of the button. */
  toStop: 'To stop: open "{account}", "{projects}", and choose "{stop}".',
  atOnce: "It takes effect at once.",

  // ---- Money is held: the receipt.
  tipHeld: "{amount} is held on your card, through {app}: a tip for {host}.",
  heldOnce: '{amount} is held on your card for your contribution to {host}\'s project "{project}", through {app}.',
  heldMonthly: '{amount} is held on your card for your monthly contribution to {host}\'s project "{project}", through {app}.',
  takenOn: "The money is taken on {when}.",
  /** After `takenOn`: of a tip, and of a contribution's payment. {url}: the page it is cancelled on. */
  tipCancelUntil: "Until then you can cancel it, and nothing is charged: {url}",
  cancelUntil: "Until then you can cancel this payment, and nothing is charged: {url}",
  givingBack: "After the money has been taken, giving it back is {host}'s decision.",
  tipIs: "A tip is a thank-you for a call that has taken place; it does not buy a call or any promised reward, and it is not a donation to a charity.",
  contributionIs: "A contribution supports the project; it does not buy a call or any promised reward, and it is not a donation to a charity.",
  receipt: "This email is your receipt.",
  noOtherEmail: "No other email is sent when the money is taken.",

  // ---- A monthly payment did not go through.
  /**
   * After what went wrong with the payment. (The area "member-terms" has the same letters for another thing: the
   * line of a list of receipts that is still empty, which a language may say differently.)
   */
  nothingChargedYet: "Nothing has been charged.",
  tryAgain: "We also try your card again by ourselves over the next days.",
  /** {when}: the moment the 7 days are over. */
  stoppedIfNot: "If no payment is in place by {when}, your monthly contribution is stopped.",
  nothingOwed: "Nothing is owed: a month that was not paid is simply not paid.",

  // ---- A hold was let go. ("Nothing was charged." follows each of the two: the area "member-terms".)
  tipLetGo: "The {amount} that was held on your card for your tip to {host} has been let go.",
  letGo: "The {amount} that was held on your card for {host}'s project has been let go.",
  bankMayShow: "Your bank may still show the hold for a few days before it disappears.",
  /** What became of the monthly contribution itself: it waits for a paused account, or it goes on. */
  pausedNotEnded: "Your monthly contribution is paused, not ended: it carries on by itself when that pause is over.",
  goesOn: "Your monthly contribution goes on: the next payment is on its usual day.",

  // ---- Money was paid back.
  tipPaidBack: "{amount} of what you paid for your tip to {host} has been paid back to your card.",
  paidBack: "{amount} of your contribution to {host}'s project has been paid back to your card.",
  banksShow: "Banks usually show it within 5 to 10 days.",

  // ---- A monthly contribution is paused.
  noNewPayment: "No new payment is started while it is paused.",
  heldLetGo: "A payment that was only held is let go (if one was being made at that very moment, it is let go or paid back in full).",
  takenBeforeStays: "Money that was already taken before is not returned by this.",
  carriesOnByItself: "When that pause is over, your contribution carries on by itself, and the months in between are never charged.",
  weWrite: "We write to you when that happens; a monthly payment is first only held and taken three days later, so there is time to stop it.",
  stopAnyTime: "You can stop it at any time, also now: {url}",

  // ---- It carries on.
  monthsNotCharged: "The months that passed while it was paused are not charged, now or later.",
  /** The founder's switch does not cover the host at the moment. */
  notTakenNow: "Contributions to this project are not being taken at the moment for another reason, so nothing is held until that is over as well.",
  heldFromToday: "The next payment can be held on your card from today.",
  heldOn: "The next payment is held on your card on {when}.",
  /** After one of the two before. */
  firstOnlyHeld: "It is first only held, and taken three days later: until then you can cancel it and pay nothing.",

  // ---- It has ended. ("No further month is held or taken." is the page's own, the area "contribution".)
  heldLetGoTold: "A payment that was only held is let go, and you are told when that is done.",
  takenStays: "Money that was already taken is not returned by this.",

  // ---- A project has ended.
  nothingChanges: "Nothing changes about what you paid: money that was taken stays with the project.",

  // ---- To the host: what becomes of the money someone gave.
  /** {fee}: the payment fee; {share}: what is hers of the tip. */
  tipFeeYours: "A payment fee of {fee} comes out of it, and {share} is yours once the money has been taken.",
  hostHeld: "The amount is first only held on their card and normally taken three days later.",
  hostCanLetGo: "Until then they, or you, can let it go.",
  tipWithEarnings: "It appears with your earnings once the money has been taken.",
  shareWithEarnings: "Your share appears with your earnings once the money has been taken.",
} as const;
export type ContributionEmailTerms = typeof CONTRIBUTION_EMAIL_TERMS;
