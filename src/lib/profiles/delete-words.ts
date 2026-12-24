/**
 * The sentences about deleting one's own account (plans/45-phone-apps/19-deleting-your-account.md),
 * in one place: the website's page at /account/delete and the phone app's door both read them from
 * here, so the two say the same.
 *
 * A plain file with nothing of the server in it. Every sentence in it may reach a phone, so it
 * says nothing about the things the apps do not have; a test reads this file and looks for their
 * names. What the website alone says about those is written in the website's page.
 */
import type { Part } from "@/lib/booking/book-words";
import { APP_NAME } from "@/lib/home/app-name";
import { SIGN_IN_WORDS } from "@/lib/home/sign-in-words";

const time = (at: Date): Part => ({ time: at.toISOString() });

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

export const DELETE_WORDS = {
  title: "Delete your account",
  /** The way to the page: the last line of the account page, and of the "18 and terms" step. */
  link: "Delete my account",
  lead: `This deletes your ${APP_NAME} account for good. It cannot be undone.`,

  // ---- What happens now: one sentence each, only where it applies.
  call: (otherName: string, startsAt: Date): Part[] => [`Your call with ${otherName} on `, time(startsAt), " is cancelled. Nobody is charged for it."],
  requests: (count: number) => (count === 1 ? "1 request that is waiting is ended." : `${count} requests that are waiting are ended.`),
  inCall: "You are in a call right now. Deleting takes you out of it at once.",
  membership: (hostName: string) => `Your membership with ${hostName} ends now. Membership time you had paid for and not used is paid back to your card.`,
  hostPage: "Your host page is taken down.",
  members: (count: number) => `Your membership ends for your ${count} ${count === 1 ? "member" : "members"}, and they are told.`,
  photo: "Your photo is deleted.",
  signedOut: "You are signed out everywhere and cannot sign in again.",

  // ---- A host's earnings she has not collected: two true totals, and nothing about where they came from. Then what
  // happens to what she leaves (part 19b): the helper sends it by itself, whole; or, while her payout account is not
  // ready, nothing can be sent.
  earnings: (ready: string, waiting: string, payoutReady: boolean) =>
    `Earnings you have not collected: ${ready} ready and ${waiting} not ready yet. ` +
    (payoutReady
      ? 'Collect what is ready first, under "Your earnings". What you leave is sent to your payout account at Stripe by itself once it is ready, less the usual collection charge of 25 cents for each send. 25 cents or less is sent whole.'
      : 'Your payout account at Stripe is not ready, so nothing can be sent to you. Finish it first, under "Getting paid".'),
  toEarnings: "Your earnings",

  // ---- "Cancel within 14 days": the membership's own words come first (member-words.ts); one of these follows them.
  fourteenPlace: "on the membership's page",
  fourteenOpen: "If you want that, do it first, on the membership's page.",
  fourteenFinishing: "Wait until the membership's page shows it finished. Deleting now ends the membership the ordinary way.",
  fourteenStopped: (supportEmail: string) => `Deleting your account does not finish it. Write to ${supportEmail} about it.`,
  toMembership: "Open the membership's page",

  // ---- For everyone alike, whatever they have.
  general: [
    "Deleting your account cancels no money you owe and stops no bank dispute. A payment made in the past can still be disputed by a customer's bank.",
    `If ${APP_NAME} has asked you to choose or answer something by a deadline, do it on the website first. A choice you already made stands. Where you do not choose in time, ${APP_NAME} answers for you.`,
  ],

  // ---- For every host alike, after the sentences for everyone: she can still object once she can no longer sign in (part 19b).
  objectLater: (supportEmail: string) => `After deleting you can still tell us that you think a take-back is wrong: write to ${supportEmail} from the account's email address.`,

  // ---- What is removed, and when: what the helper's daily round really does (part 19c, src/lib/profiles/wiping.ts).
  wiped: [
    `Within ${WIPE_WITHIN_DAYS} days we remove your name, your email address, your photo, your sign-ins and what you wrote.`,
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

  // ---- The form.
  tick: "I understand that this cannot be undone.",
  passwordLabel: "Your password",
  codeLabel: "A code from your authenticator app",
  button: "Delete my account for good",

  // ---- The refusals. Each says that nothing was deleted.
  noTick: "Please tick the box first.",
  wrongPassword: "That password is not right. Nothing was deleted.",
  wrongCode: "That code is not right. Nothing was deleted.",
  tooManyTries: "Too many wrong tries. Please try again in an hour. Nothing was deleted.",
  /** Website only: the app has no Google sign-in, so everyone signed in there has a password. */
  noPassword: 'You sign in with Google or Facebook, so there is no password to confirm with. To add one, sign out and use "Forgot password" on the sign-in page. Then come back here.',
  off: "Deleting an account is not available right now. Nothing was deleted.",
  failed: "Something went wrong. Nothing was deleted. Please try again.",

  // ---- Afterwards.
  done: SIGN_IN_WORDS.accountDeleted,
  /** Said by the app when no answer to the press came back: it may have been done or not. */
  noAnswer: (supportEmail: string) => `We could not confirm that your account was deleted. Check your email, or write to ${supportEmail}.`,

  // ---- The website's page for someone who is not logged in.
  logIn: "Sign in to delete your account",
  cannotLogIn: (supportEmail: string) => `If you cannot sign in, write to ${supportEmail} from the account's email address.`,
} as const;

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
