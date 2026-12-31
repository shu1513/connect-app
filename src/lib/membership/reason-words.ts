/**
 * The reasons a membership keeps in the database, as a person reads them: the area "membership-reasons"
 * (plans/171-the-app-in-your-language/04-everything-else.md, piece 4b; rule 2 of that part).
 *
 * Why a membership ended, why an amount goes back to a member's card and why a member's coming call was cancelled
 * are written down as English text at the moment it happens, and shown again later, perhaps to a reader of another
 * language. What is SAVED stays exactly as it is: the steps go on writing the same English, and the code that
 * compares a saved reason compares that English. What a person READS is looked up from it when it is shown:
 * `membershipReasonSaid`, below, the one look-up for all three kinds.
 *
 * Every sentence here is, to the letter, a text that some step saves (the unit test beside this file holds each
 * against the step that writes it). One is not: a pay-back that came only from calls the host cancelled is saved
 * without her name ("The host cancelled the booking.", `HOST_CANCELLED_REASON`), and read with it.
 *
 * Sentences only; the saved text of that one reason and the look-up stand below the list. Plain: nothing of the
 * database is read here, and nothing outside src/lib/home is imported.
 */
import { say } from "../home/say";
import { saidAgain } from "../home/said-again";

export const MEMBERSHIP_REASONS = {
  /**
   * Why a membership ended (`memberships.endedReason`). Each stands after "Ended: " and before a full stop, on the
   * member's own page; a host is never shown one.
   */
  ended: {
    /**
     * Her own "End membership" (`ENDED_BY_HOST`, ./rules.ts). Kept in the database and shown on the founder's pages;
     * the member and the host no longer read it (plans/196-a-message-when-she-ends-a-membership.md): their
     * sentences say "has ended." with no reason.
     */
    byHost: "the host ended it",
    /** The member's bank disputed one of its payments (`ENDED_BY_DISPUTE`, ./rules.ts). */
    byDispute: "the member's bank disputed a membership payment",
    /** `FOURTEEN_DAYS_REASON`, ./fourteen-days.ts. */
    within14Days: "it was cancelled within 14 days of joining, as the member asked",
    // An invitation that ended without a joining (./join.ts, ./state.ts).
    invitationRanOut: "the invitation ran out",
    invitationTakenBack: "the invitation was taken back",
    /** The invited person pressed "Decline" (plans/195-invite-with-a-message.md). */
    invitationDeclined: "the invitation was declined",
    joiningNotFinished: "the invitation ran out before joining was finished",
    // What ends every membership of an account, or of two people (./state.ts, src/lib/profiles/closing.ts,
    // src/lib/profiles/profiles.ts, src/lib/safety/blocks.ts).
    accountPaused: "one of the two accounts was paused",
    accountClosed: "one of the two accounts was closed",
    hostNotBookable: "the host can no longer be booked",
    /** One of the two blocked the other. It never says who. */
    cannotGoOn: "it can no longer go on",
  },
  /**
   * Why an amount goes back to a member's card (`membership_refunds.reason`). Each is a whole sentence that stands
   * after "$15.00 paid back to your card." or "$15.00 is being paid back to your card.", so it says why and not that
   * the money has arrived.
   */
  payBack: {
    /** Saved without her name; `host` is put in when the member reads it. */
    hostCancelled: "{host} cancelled the booking.",
    // The end of a month (`monthEndReason`, ./rules.ts).
    hostNotTakingCalls: "The host was not taking calls for part of this month, so the time that was not used by its end goes back.",
    hostCaused: "Time the host cancelled or was not there for, and that was not used again by the end of the month.",
    // A membership that stopped before its month's end (./ending.ts).
    membershipEnded: "Your membership ended, so the time you had not used is paid back.",
    accountPaused: "Your membership was paused because one of the two accounts was paused, so the time you had not used is paid back.",
    /** A payment that went through after its month had been given up (./months.ts). */
    wentThroughLate: "This payment went through after the month had been given up, so all of it is paid back.",
    // Time of one call that comes back after the member can no longer book with it (./calls.ts, ./give-back.ts).
    notUsedForCall: "Membership time that was set aside for a call and not used for it.",
    givenBackAfterwards: "Membership time a call had used, given back afterwards.",
  },
  /**
   * Why a member's coming call was cancelled when the membership stopped (./ending.ts; kept on the call's booking).
   * No screen shows these yet: today only the email about the cancelled call says them (part 5 of the plan).
   */
  call: {
    membershipEnded: "the membership ended",
    membershipPaused: "the membership was paused",
  },
} as const;
export type MembershipReasons = typeof MEMBERSHIP_REASONS;

/**
 * The reason written on a month-end pay-back that came only from calls the host cancelled herself, as it is SAVED.
 * It is stored without her name: the name is put in when the member reads it (`membershipReasonSaid`), so a host
 * whose account is later wiped does not stay named in a stored sentence.
 */
export const HOST_CANCELLED_REASON = "The host cancelled the booking.";

/** One reading of the list for each language's object: the look-up is asked once for every line of a page. */
const kept = new WeakMap<MembershipReasons, (text: string) => string>();

/**
 * A saved reason as a person reads it, in the reader's language: THE look-up for why a membership ended, why an
 * amount goes back to a card, and why a member's coming call was cancelled.
 *
 * `said`: the area in the reader's language, `words(language, "membership-reasons")`. `reason`: the text as the
 * database keeps it. `hostName`: for a pay-back's reason, the host as the reader may see her (her name, or a
 * stand-in such as "your host"); it begins that sentence in English, so its first letter is made a capital where
 * the sentence begins with it, and left alone where a language puts the name elsewhere.
 *
 * A text it does not know is handed back as it is: a reason the founder typed, one from before a sentence was
 * reworded, or a reason of another kind.
 */
export function membershipReasonSaid(said: MembershipReasons, reason: string, language: string, hostName?: string): string {
  if (reason === HOST_CANCELLED_REASON) {
    // Without a name there is nothing to say it with: the saved sentence, as it is.
    if (hostName === undefined) return reason;
    const sentence = said.payBack.hostCancelled;
    // A stand-in such as "your host" begins the sentence in English: a capital there, and only there.
    const first = /^[^\p{L}\p{N}]*\{host\}/u.test(sentence);
    return say(sentence, { host: first ? `${hostName.charAt(0).toUpperCase()}${hostName.slice(1)}` : hostName }, language);
  }
  let again = kept.get(said);
  if (!again) {
    again = saidAgain([[MEMBERSHIP_REASONS, said]], {}, language);
    kept.set(said, again);
  }
  return again(reason);
}
