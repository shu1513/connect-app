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

const time = (at: Date): Part => ({ time: at.toISOString() });

export const DELETE_WORDS = {
  title: "Delete your account",
  /** The way to the page: the last line of the account page, and of the "18 and terms" step. */
  link: "Delete my account",
  lead: "This deletes your Connect account for good. It cannot be undone.",

  // ---- What happens now: one sentence each, only where it applies.
  call: (otherName: string, startsAt: Date): Part[] => [`Your call with ${otherName} on `, time(startsAt), " is cancelled. Nobody is charged for it."],
  requests: (count: number) => (count === 1 ? "1 request that is waiting is ended." : `${count} requests that are waiting are ended.`),
  inCall: "You are in a call right now. Deleting takes you out of it at once.",
  membership: (hostName: string) => `Your membership with ${hostName} ends now. Membership time you had paid for and not used is paid back to your card.`,
  hostPage: "Your host page is taken down.",
  members: (count: number) => `Your membership ends for your ${count} ${count === 1 ? "member" : "members"}, and they are told.`,
  photo: "Your photo is deleted.",
  signedOut: "You are signed out everywhere and cannot sign in again.",

  // ---- A host's earnings she has not collected: two true totals, and nothing about where they came from.
  // (Part 19b gives this sentence its second half: what is sent by itself afterwards.)
  earnings: (ready: string, waiting: string) => `Earnings you have not collected: ${ready} ready and ${waiting} not ready yet. Collect what is ready first, under "Your earnings".`,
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
    "If Connect has asked you to choose or answer something by a deadline, do it on the website first. A choice you already made stands. Where you do not choose in time, Connect answers for you.",
  ],

  // ---- What is removed, and when. (Part 19c, which does the removing, gives these their final words.)
  wiped: [
    "Within 30 days we remove your name, your email address, your photo and what you wrote.",
    "Records of your calls and payments are kept without your name, as the privacy page says.",
    "If money of yours or a bank dispute is still open then, your name, your email address and the records of that payment are kept until it is closed.",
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
  noPassword: 'You log in with Google, so there is no password to confirm with. To add one, log out and use "Forgot password" on the login page. Then come back here.',
  off: "Deleting an account is not available right now. Nothing was deleted.",
  failed: "Something went wrong. Nothing was deleted. Please try again.",

  // ---- Afterwards.
  done: "Your account is deleted. We have sent you an email that says so.",
  /** Said by the app when no answer to the press came back: it may have been done or not. */
  noAnswer: (supportEmail: string) => `We could not confirm that your account was deleted. Check your email, or write to ${supportEmail}.`,

  // ---- The website's page for someone who is not logged in.
  logIn: "Log in to delete your account",
  cannotLogIn: (supportEmail: string) => `If you cannot log in, write to ${supportEmail} from the account's email address.`,
} as const;

/**
 * The email at the lock, written straight to the person's address in the same database step. It
 * says what the screen said, in the past tense, and gives the account's own number as a reference
 * to name when writing to support later. It says the photo is deleted only when one was. (The second
 * email it promises, when the details are removed, is part 19c's: the switch stays off until that is merged.)
 */
export function deletedEmail(input: { name: string; reference: string; supportEmail: string; /** A photo of theirs was deleted at the lock. False for someone with none, and for one Connect removed and kept for a report. */ photoDeleted: boolean }): { subject: string; text: string } {
  return {
    subject: "You deleted your Connect account",
    text:
      `Hi ${input.name},\n\n` +
      "You deleted your Connect account. It is closed, and nobody can sign in to it.\n\n" +
      `Requests that were waiting are ended, and calls that had not started are cancelled at no charge to anyone. Memberships you were part of have ended.${input.photoDeleted ? " Your photo is deleted." : ""}\n\n` +
      "Deleting your account cancelled no money you owe and stopped no bank dispute. A payment made in the past can still be disputed by a customer's bank.\n\n" +
      "Your details are removed within 30 days. If money of yours or a bank dispute is still open then, your name, your email address and the records of that payment are kept until it is closed. A second email tells you when we have finished removing your details.\n\n" +
      `If you write to us about this account, name this reference: ${input.reference}\n\n` +
      `—\nConnect · questions: ${input.supportEmail}`,
  };
}
