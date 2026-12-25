/**
 * The sentences about deleting one's own account (plans/45-phone-apps/19-deleting-your-account.md),
 * in one place: the website's page at /account/delete and the phone app's door both read them from
 * here, so the two say the same.
 *
 * Three areas (plans/171-the-app-in-your-language/04-everything-else.md, piece 4i), each an object of
 * sentences written whole:
 * - "delete-account" (`DELETE_ACCOUNT_WORDS`): names, labels and ways on;
 * - "delete-account-terms" (`DELETE_ACCOUNT_TERMS`): what the person goes ahead on when they press, an area
 *   of its own so that a round of translating can leave it out until a lawyer has read it;
 * - "delete-account-refusals" (`DELETE_ACCOUNT_REFUSALS`): why nothing was deleted.
 * `deleteSaid`, below them, picks a sentence and fills its blanks for one reader; a page or the door asks
 * `deleteSaidIn(language)` (./delete-said.ts). `DELETE_WORDS` is the same in English under its old name.
 *
 * Every sentence in this file may reach a phone, so it says nothing about the things the apps do not
 * have; a test reads this file and looks for their names. What the website alone says about those is
 * an area of its own, in a file of its own (./delete-web-terms.ts), which the door never reads.
 *
 * Not here, because a sentence stands once: "Password" and "Your account is deleted. …" (the area
 * "sign-in"), "My earnings" (the area "hosting"), "your host" (the area "membership").
 */
import type { Part } from "@/lib/booking/book-words";
import { APP_NAME } from "@/lib/home/app-name";
import { sentenceLanguage } from "@/lib/home/day-names";
import { HOSTING_FRAME_WORDS } from "@/lib/home/hosting-frame-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { say } from "@/lib/home/say";
import { sentenceParts } from "@/lib/home/sentence-parts";
import { SIGN_IN_WORDS } from "@/lib/home/sign-in-words";
import { MEMBERSHIP_WORDS } from "@/lib/membership/member-sentences";

/**
 * The promise: a deleted account's details are removed within this many days (part 19c; the builder's number, for
 * the lawyer). The helper's round runs once a day, so it takes an account from a day earlier (`WIPE_FROM_DAYS`):
 * someone who deletes at noon is then still inside the promise.
 */
export const WIPE_WITHIN_DAYS = 30;
export const WIPE_FROM_DAYS = WIPE_WITHIN_DAYS - 1;
/**
 * The round runs at this hour of every day (UTC), and once when the helper starts. A fixed time of day, not "a day
 * after the last round ended": a round that took an hour would otherwise push every later one back, and the day the
 * promise leaves would be used up.
 */
export const WIPE_ROUND_HOUR_UTC = 3;
/** The next moment of that hour after this one. */
export function nextWipeRoundAfter(now: Date): Date {
  const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), WIPE_ROUND_HOUR_UTC));
  if (next.getTime() <= now.getTime()) next.setUTCDate(next.getUTCDate() + 1);
  return next;
}

/** Names, labels and ways on (the area "delete-account"). `{supportEmail}`: where to write. */
export const DELETE_ACCOUNT_WORDS = {
  /** The name of the page and of the app's screen, and of the button that leads to it in the phone apps. */
  title: "Delete my account",
  /** The way from a line about "Cancel within 14 days" to that membership's own page. */
  toMembership: "Open the membership's page",
  /** The field for the second sign-in step, only for an account that has one. */
  codeLabel: "A code from my authenticator app",
  /** Said by the app when no answer to the press came back: it may have been done or not. */
  noAnswer: "We could not confirm that your account was deleted. Check your email, or write to {supportEmail}.",

  // ---- The website's page alone.
  back: "Back to my account",
  /** For someone who is not signed in. */
  logIn: "Sign in to delete my account",
  cannotLogIn: "If you cannot sign in, write to {supportEmail} from the account's email address.",

  /**
   * The other person of a coming call, inside that call's sentence, where their name may not be shown and they
   * are the reader's customer. (Where they are the reader's host it is "your host", the word of a member's pages.)
   */
  yourCustomer: "your customer",
} as const;
export type DeleteAccountWords = typeof DELETE_ACCOUNT_WORDS;

/**
 * What a person goes ahead on when they delete their account (the area "delete-account-terms"): that it is for
 * good, what happens at the press to their calls, requests, memberships, page and photo, what becomes of a host's
 * earnings and of money owed, what is removed and what is kept and for how long, and the box they must tick with
 * the button they press. **An area of its own, holding only such sentences**: a round of translating can leave it
 * out until a lawyer has read it. Nothing is written down about these sentences when the button is pressed: no
 * version of them is recorded, and none is changed here.
 *
 * `{app}`: the app's name. `{supportEmail}`: where to write.
 */
export const DELETE_ACCOUNT_TERMS = {
  lead: "This deletes your {app} account for good. It cannot be undone.",

  // ---- What happens now: one sentence each, only where it applies.
  inCall: "You are in a call right now. Deleting takes you out of it at once.",
  /** `{name}`: the other person of the call. "<when></when>": the call's start, which the reader's own device writes. */
  call: "Your call with {name} on <when></when> is cancelled. Nobody is charged for it.",
  requests: "{count, plural, one {# request that is waiting is ended.} other {# requests that are waiting are ended.}}",
  /** One for each membership the person is a member of. `{host}`: its host. */
  membership: "Your membership with {host} ends now. Membership time you had paid for and not used is paid back to your card.",
  hostPage: "Your host page is taken down.",
  /** For a host with members: it follows `hostPage` in the same line. */
  members: "Your membership ends for your {count, plural, one {# member} other {# members}}, and they are told.",
  photo: "Your photo is deleted.",
  signedOut: "You are signed out everywhere and cannot sign in again.",

  // ---- A host's earnings she has not collected: two true totals, and nothing about where they came from. Then what
  // happens to what she leaves (part 19b): the helper sends it by itself, whole; or, while her payout account is not
  // ready, nothing can be sent. `{ready}`, `{waiting}`: the two amounts.
  earningsReady:
    'Earnings you have not collected: {ready} ready and {waiting} not ready yet. Collect what is ready first, under "My earnings". What you leave is sent to your payout account at Stripe by itself once it is ready, less the usual collection charge of 25 cents for each send. 25 cents or less is sent whole.',
  earningsNotReady: 'Earnings you have not collected: {ready} ready and {waiting} not ready yet. Your payout account at Stripe is not ready, so nothing can be sent to you. Finish it first, under "Getting paid".',

  // ---- "Cancel within 14 days": the membership's own words come first (the areas "member-terms" and
  // "fourteen-days-terms"); one of `fourteenOpen`, `fourteenFinishing` and `fourteenStopped` follows them.
  /**
   * A request on record that the helper is finishing, as a member's own page says it, but for its last words: that
   * page has the button, this one does not, so "here" is "on the membership's page". `{day}`: the day the request
   * counts from, as the record has it, "2026-12-05".
   */
  fourteenPressedThere:
    "You pressed \"Cancel within 14 days\" on {day} (UTC), in time, and it could not be finished yet. It is on record, so the 14 days cannot run out on it: we keep trying to finish it by ourselves, and you can press the button again on the membership's page.",
  /** The same for a request that reached us in writing. */
  fourteenWrittenThere:
    "Your request to cancel within 14 days reached us on {day} (UTC), in time, and it could not be finished yet. It is on record, so the 14 days cannot run out on it: we keep trying to finish it by ourselves, and you can press the button again on the membership's page.",
  fourteenOpen: "If you want that, do it first, on the membership's page.",
  fourteenFinishing: "Wait until the membership's page shows it finished. Deleting now ends the membership the ordinary way.",
  fourteenStopped: "Deleting your account does not finish it. Write to {supportEmail} about it.",

  // ---- For everyone alike, whatever they have.
  general: [
    "Deleting your account cancels no money you owe and stops no bank dispute. A payment made in the past can still be disputed by a customer's bank.",
    "If {app} has asked you to choose or answer something by a deadline, do it on the website first. A choice you already made stands. Where you do not choose in time, {app} answers for you.",
  ],

  // ---- For every host alike, after the sentences for everyone: she can still object once she can no longer sign in (part 19b).
  objectLater: "After deleting you can still tell us that you think a take-back is wrong: write to {supportEmail} from the account's email address.",

  // ---- What is removed, and when: what the helper's daily round really does (part 19c, src/lib/profiles/wiping.ts).
  wiped: [
    /** `{days}`: the promise, `WIPE_WITHIN_DAYS`. */
    "Within {days, plural, one {# day} other {# days}} we remove your name, your email address, your photo, your sign-ins and what you wrote.",
    // "A payment you were part of", not "money of yours": a host's take-back after a customer's refund is open on the
    // customer's payment too, and keeps his name and address until it is settled (wiping.ts).
    "If a payment you were part of still has something open then (money on its way, a bank dispute, or money owed back after a refund), we keep your name, your email address and the records of that payment until it is closed, and remove the rest.",
    // plans/81-do-not-delete-yet.md, part 3: an open report about a call holds like an open payment does; staff's mark
    // "There is a case, keep this" holds only its own record and that record's emails (wiping.ts).
    "The same goes for a call of yours with a refund request that still needs an answer or a report we have not closed: we keep its records, your name and your email address until it is closed. A refund request or a report that is needed for a legal claim, a complaint or a request from an authority is kept, with its emails, until that is over.",
    "Records of calls and payments are kept without your name. Reports, and a picture we had to remove and report, are kept for as long as the privacy page says.",
    // Two things kept apart (part 19b): the cards go, the payout account stays.
    "Your saved cards are removed at Stripe. A payout account at Stripe stays open, so that money can still reach you.",
    "An email tells you when your details are removed.",
  ],

  // ---- The form: the box that must be ticked, and the button.
  tick: "I understand that this cannot be undone.",
  button: "Delete my account for good",
} as const;
export type DeleteAccountTerms = typeof DELETE_ACCOUNT_TERMS;

/**
 * Why the press deleted nothing (the area "delete-account-refusals"). Each says that nothing was deleted. An area
 * of its own: only areas so named are looked in for a refusal's sentence.
 */
export const DELETE_ACCOUNT_REFUSALS = {
  noTick: "Please tick the box first.",
  wrongPassword: "That password is not right. Nothing was deleted.",
  wrongCode: "That code is not right. Nothing was deleted.",
  tooManyTries: "Too many wrong tries. Please try again in an hour. Nothing was deleted.",
  /** Website only: the app has no Google sign-in, so everyone signed in there has a password. The page also shows it in the place of the form. */
  noPassword: 'You sign in with Google or Facebook, so there is no password to confirm with. To add one, sign out and use "Forgot password" on the sign-in page. Then come back here.',
  off: "Deleting an account is not available right now. Nothing was deleted.",
  failed: "Something went wrong. Nothing was deleted. Please try again.",
} as const;
export type DeleteAccountRefusals = typeof DELETE_ACCOUNT_REFUSALS;

/**
 * The sentences `deleteSaid` picks from, as said to one reader: the two areas above, and four sentences that
 * stand in other areas already.
 */
export type DeleteSet = {
  words: DeleteAccountWords;
  terms: DeleteAccountTerms;
  /** "Password" and "Your account is deleted. We have sent you an email that says so." (the area "sign-in"). */
  password: string;
  done: string;
  /** "My earnings" (the area "hosting"). */
  myEarnings: string;
  /** "your host" (the area "membership"). */
  yourHost: string;
};

/** The same in English, as it is written in the code. */
export const ENGLISH_DELETE: DeleteSet = { words: DELETE_ACCOUNT_WORDS, terms: DELETE_ACCOUNT_TERMS, password: SIGN_IN_WORDS.password, done: SIGN_IN_WORDS.accountDeleted, myEarnings: HOSTING_FRAME_WORDS.app.earnings, yourHost: MEMBERSHIP_WORDS.yourHost };

/**
 * Every sentence about deleting an account for one reader: `set` is the sentences in the reader's language,
 * `language` that language. Each entry is a finished sentence, or a function that fills one.
 *
 * A stand-in for a name ("your host") stands INSIDE a sentence, so it is said in that sentence's language: English
 * while the sentence still waits for its translation, so that nobody reads half of each.
 */
export function deleteSaid(set: DeleteSet, language: Language) {
  const { words: W, terms: T } = set;
  const app = { app: APP_NAME };
  /** A stand-in inside `said` (`english`: the same entry as written in the code): the reader's, or the English one. */
  const inside = (said: string, english: string, theirs: string, plain: string): string => (sentenceLanguage(said, english, language) === language ? theirs : plain);

  return {
    title: W.title,
    /** The way to the page: the last line of the account screen, and of the "18 and terms" step. */
    link: W.title,
    lead: say(T.lead, app, language),

    // ---- What happens now.
    call: (otherName: string, startsAt: Date): Part[] => sentenceParts(T.call, { name: otherName }, { when: startsAt.toISOString() }, language),
    /** The other person of a coming call whose name may not be shown, for `call`. `other`: what they are to the reader. */
    callOther: (other: "host" | "customer"): string => (other === "host" ? inside(T.call, DELETE_ACCOUNT_TERMS.call, set.yourHost, ENGLISH_DELETE.yourHost) : inside(T.call, DELETE_ACCOUNT_TERMS.call, W.yourCustomer, DELETE_ACCOUNT_WORDS.yourCustomer)),
    requests: (count: number) => say(T.requests, { count }, language),
    inCall: T.inCall,
    membership: (hostName: string) => say(T.membership, { host: hostName }, language),
    /** A membership's host whose name may not be shown, for `membership`. */
    membershipHost: inside(T.membership, DELETE_ACCOUNT_TERMS.membership, set.yourHost, ENGLISH_DELETE.yourHost),
    hostPage: T.hostPage,
    members: (count: number) => say(T.members, { count }, language),
    photo: T.photo,
    signedOut: T.signedOut,

    // ---- A host's earnings she has not collected.
    earnings: (ready: string, waiting: string, payoutReady: boolean) => say(payoutReady ? T.earningsReady : T.earningsNotReady, { ready, waiting }, language),
    toEarnings: set.myEarnings,

    // ---- "Cancel within 14 days".
    /** A request on record that is being finished: where the membership's own page says "here", this says where the button is. */
    fourteenAsked: (asked: { day: string; inWriting: boolean }) => say(asked.inWriting ? T.fourteenWrittenThere : T.fourteenPressedThere, { day: asked.day }, language),
    fourteenOpen: T.fourteenOpen,
    fourteenFinishing: T.fourteenFinishing,
    fourteenStopped: (supportEmail: string) => say(T.fourteenStopped, { supportEmail }, language),
    toMembership: W.toMembership,

    // ---- For everyone alike; for every host; what is removed, and when.
    general: T.general.map((sentence) => say(sentence as string, app, language)),
    objectLater: (supportEmail: string) => say(T.objectLater, { supportEmail }, language),
    wiped: T.wiped.map((sentence) => say(sentence as string, { days: WIPE_WITHIN_DAYS }, language)),

    // ---- The form.
    tick: T.tick,
    passwordLabel: set.password,
    codeLabel: W.codeLabel,
    button: T.button,

    // ---- Afterwards.
    done: set.done,
    noAnswer: (supportEmail: string) => say(W.noAnswer, { supportEmail }, language),

    // ---- The website's page alone.
    back: W.back,
    logIn: W.logIn,
    cannotLogIn: (supportEmail: string) => say(W.cannotLogIn, { supportEmail }, language),
  };
}
export type DeleteSaid = ReturnType<typeof deleteSaid>;

/**
 * The same sentences in English under their old name, with the refusals beside them: for whoever still reads them
 * (the check scripts, the tests). A page and the door read `deleteSaidIn(language)` (./delete-said.ts) and the
 * area of the refusals.
 */
export const DELETE_WORDS = { ...deleteSaid(ENGLISH_DELETE, ENGLISH), ...DELETE_ACCOUNT_REFUSALS } as const;

// plans/171, part 5.
/**
 * The email at the lock, written straight to the person's address in the same database step. It
 * says what the screen said, in the past tense, and gives the account's own number as a reference
 * to name when writing to support later. It says the photo is deleted only when one was. (The second
 * email it promises is `removedEmail`, below.)
 *
 * A host also reads what happens to earnings she left, in general words with no amounts, and how to
 * object to a take-back now that she cannot sign in (part 19b).
 */
export function deletedEmail(input: {
  name: string;
  reference: string;
  supportEmail: string;
  /** A photo of theirs was deleted at the lock. False for someone with none, and for one Connect removed and kept for a report. */
  photoDeleted: boolean;
  /** They had a host profile. */
  host?: boolean;
}): { subject: string; text: string } {
  return {
    subject: `You deleted your ${APP_NAME} account`,
    text:
      `Hi ${input.name},\n\n` +
      `You deleted your ${APP_NAME} account. It is closed, and nobody can sign in to it.\n\n` +
      `Requests that were waiting are ended, and calls that had not started are cancelled at no charge to anyone. Memberships you were part of have ended.${input.photoDeleted ? " Your photo is deleted." : ""}\n\n` +
      "Deleting your account cancelled no money you owe and stopped no bank dispute. A payment made in the past can still be disputed by a customer's bank.\n\n" +
      (input.host
        ? "Earnings you had not collected are sent to your payout account at Stripe by themselves once they are ready, less the usual collection charge of 25 cents for each send. 25 cents or less is sent whole. An email tells you each time. " +
          `You can still tell us that you think a take-back is wrong: write to ${input.supportEmail} from the account's email address.\n\n`
        : "") +
      `Your details are removed within ${WIPE_WITHIN_DAYS} days. If a payment you were part of still has something open then (money on its way, a bank dispute, or money owed back after a refund), your name, your email address and the records of that payment are kept until it is closed. The same goes for a call with a refund request that still needs an answer or a report we have not closed. A refund request or a report that is needed for a legal claim, a complaint or a request from an authority is kept, with its emails, until that is over. A second email tells you when we have finished removing your details.\n\n` +
      "Your saved cards are removed at Stripe. A payout account at Stripe stays open, so that money can still reach you.\n\n" +
      `If you write to us about this account, name this reference: ${input.reference}\n\n` +
      `—\n${APP_NAME} · questions: ${input.supportEmail}`,
  };
}

/**
 * The second and last email (part 19c): written in the step that removes the name and the address, to the address as
 * it was, once. It names nobody: by then the name is gone. It says what was removed, what is kept and for how long,
 * and the reference the first email gave.
 */
export function removedEmail(input: { reference: string; supportEmail: string }): { subject: string; text: string } {
  return {
    subject: `Your details have been removed from ${APP_NAME}`,
    text:
      "Hello,\n\n" +
      `You deleted your ${APP_NAME} account. We have now removed your details: your name, your email address, your photo, your sign-ins and what you wrote. Your saved cards are removed at Stripe. If you did an ID check, Stripe has been asked to remove its pictures, which can take Stripe a few days.\n\n` +
      "What is kept: records of calls and payments, without your name, for as long as the law asks for them. Reports, and a picture we had to remove and report, are kept for as long as the privacy page says. A refund request or a report that is needed for a legal claim, a complaint or a request from an authority is kept with what was written in it, and with its emails, until that is over. A payout account at Stripe stays open; Stripe keeps what it must under its own duties.\n\n" +
      // (An email kept for such a case is kept whole, so it still shows the address it was sent to, and a report keeps
      // what it captured: wiping.ts.)
      `This is the last email from ${APP_NAME} to this address. We have removed the address from your account. It can still appear inside a record we keep, such as a report or an email kept for a legal claim, a complaint or a request from an authority.\n\n` +
      `If you write to us about this, name this reference: ${input.reference}\n\n` +
      `—\n${APP_NAME} · questions: ${input.supportEmail}`,
  };
}
