/**
 * The emails about a person's page and account, as sentences
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5j): a host's page approved, declined or
 * suspended; an account taken off a profile; a country that has changed; an account closed by the app's people;
 * and the two emails of an account its owner deleted. Two areas:
 *
 * - `PROFILE_EMAIL` ("profile-email"): the ordinary sentences.
 * - `PROFILE_EMAIL_TERMS` ("profile-email-terms"): what tells a person about their rights, about what a decision
 *   stops or ends, and about what deleting does and keeps. **An area of its own, holding only such sentences**, so
 *   that a round of translating can leave it out until a lawyer has read it (rule 8 of that part).
 *
 * Each is written in the language of the person who RECEIVES the email, never of whoever pressed
 * (src/lib/receiver-language.ts). A paragraph of an email is one entry: one or more whole sentences with their
 * blanks. The greeting and the last lines are the frame's (the area "email-frame"). A link stands on a line of its
 * own under the sentence that leads to it, so it is no part of any sentence here.
 *
 * Not here, because a sentence stands once: what the email "Your country has changed" says (the area "country"),
 * the titles of the rules in a reason (the area "paused-account-terms"), and "Your saved cards are removed at
 * Stripe. …" (the area "delete-account-terms"). The two emails of a deleted account are written in
 * ./delete-words.ts beside the screen's sentences, and are part of the second area here (`deleting`).
 *
 * `{app}`: the app's name. `{supportEmail}`: where to write. Only the server says these areas, and only in an
 * email: they are never bundled into the phone apps, and their door never says them (the email about a closed
 * account names monthly contributions, which the apps do not have).
 *
 * The two objects hold sentences only. A plain file with nothing of the server in it.
 */
import { EMAIL_FRAME, emailFrameIn, type EmailFrame } from "@/lib/email-frame-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { PAUSED_ACCOUNT_TERMS, type PausedAccountTerms } from "@/lib/safety/paused-words";
import { DELETING_EMAILS } from "./delete-words";

export const PROFILE_EMAIL = {
  // ---- A host's page goes live. The link to the Hosting page follows `approvedNext` on a line of its own.
  // (People can ask her before her ID check and her payouts; she needs the two to accept: plans/176, part 2.)
  approvedSubject: "Your {app} page is approved",
  /** `{url}`: her page. */
  approvedPublic: "Your host page is approved and public: {url}",
  /** `{url}`: her page. She chose "Unlisted" before it went live (plans/188-unlisted-page.md). */
  approvedUnlisted: "Your host page is approved and unlisted: {url}",
  approvedHidden: "Your host profile is approved. Your page is hidden by you at the moment; you can show it again on your Hosting page.",
  approvedNext: "People can ask you for a call once your hours are set on your calendar. To accept a call you need your ID check and your payouts. Your Hosting page shows what is left to do:",

  // ---- A confirmed account taken off by the app's people. `{account}`: the network and the account's name
  // ("Instagram @maya"). The link to the page follows `connectAgain` or `confirmAgain` on a line of its own.
  /** For someone with no host profile, who had connected the account for their photo. */
  takenOffAccountSubject: "An account was taken off your {app} account",
  takenOffAccount: "We removed {account} from your {app} account, because we could not be sure that it is yours. If your photo came from it, the photo was removed too.",
  connectAgain: "If the account is yours, you can connect it again on your Account page:",
  /** For a host. */
  takenOffProfileSubject: "An account was taken off your {app} profile",
  takenOffProfile: "We took the account {account} off your {app} profile, because we could not be sure that it is yours to show there.",
  confirmAgain: "If the account is yours, you can confirm it again on your Account page:",
  mistakeAnswer: "If you think this is a mistake, answer this email.",

  // ---- A host's country has changed after a move: the subject. The words are the page's own (the area "country").
  movedSubject: "Your country on {app} has changed",
} as const;
export type ProfileEmail = typeof PROFILE_EMAIL;

export const PROFILE_EMAIL_TERMS = {
  // ---- A host's page declined or suspended. The reason follows `theReason` in a paragraph of its own: the rule,
  // and the facts as the app's people typed them (the Host Agreement promises it).
  declinedSubject: "Your {app} host profile was not approved",
  declined: "Your host profile was not approved. Your page is not public.",
  suspendedSubject: "Your {app} host page has been suspended",
  suspended: "Your host page has been suspended and is no longer public. Requests that are waiting for your answer are being ended, and your upcoming calls are being cancelled at no charge to your customers.",
  /** Over the reason, also in the email about a closed account. */
  theReason: "The reason:",
  /** Under it, in the same emails. */
  mistakeWrite: "If you think this is a mistake, write to {supportEmail} and say what you want looked at again. A person reads it.",

  /** A host's last automatically confirmed account was taken off: her page is not shown. */
  pageNeedsAccount: "Your page needs one Instagram, TikTok or YouTube account that is confirmed automatically, and it has none now, so your page is not shown until such an account is confirmed again.",

  // ---- An account closed by the app's people.
  closedSubject: "Your {app} account has been closed",
  closed: "Your {app} account has been closed. You can no longer sign in. Requests that were waiting are ended, and calls that had not started are cancelled at no charge to anyone. Memberships and monthly contributions you were part of have ended.",
  /** The reason of a closing at the person's own wish, as the founder's form writes it down: it names no rule. */
  closedOwnRequest: "You asked us to close your account.",

  // ---- The two emails of an account its owner deleted (./delete-words.ts).
  deleting: DELETING_EMAILS,
} as const;
export type ProfileEmailTerms = typeof PROFILE_EMAIL_TERMS;

/**
 * The two areas as one receiver reads them, with the frame every email shares, the receiver's language, and what
 * a reason is looked up in: the reasons a decision keeps in English, as that receiver reads them (the area
 * "paused-account-terms", which has the titles of the rules).
 */
export type ProfileEmailSaid = { own: ProfileEmail; terms: ProfileEmailTerms; paused: PausedAccountTerms; frame: EmailFrame; language: Language };

/** The same in English, as the code writes it: for the checks and the tests, and for whoever is handed no receiver. */
export const ENGLISH_PROFILE_EMAIL: ProfileEmailSaid = { own: PROFILE_EMAIL, terms: PROFILE_EMAIL_TERMS, paused: PAUSED_ACCOUNT_TERMS, frame: emailFrameIn(EMAIL_FRAME, ENGLISH), language: ENGLISH };
