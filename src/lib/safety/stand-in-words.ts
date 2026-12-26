/**
 * The sentences of the report "Someone else took my call" (plans/62-stand-in-hosts.md, part 1;
 * plans/179-someone-else-took-my-call-without-staff.md). No database, nothing of the server: one
 * set for the website and for the phone app, which is sent them.
 *
 * This one reason changes what a call is charged: the customer is not charged when the two were
 * in the call together for 3 minutes or less. It is the one exception to "a report is about
 * safety, not about money" (plans/57-a-report-is-not-about-money.md). The app decides it by the
 * call's record, not staff.
 *
 * What a person reads stands in the areas "report-terms" and "report-refusals" (./report-sentences.ts;
 * plans/171-the-app-in-your-language/04-everything-else.md, piece 4g), and the functions here pick and fill it in
 * the reader's language. What is SAVED is written here and stays English, byte for byte, whoever reads: the
 * sentence on a payment that waits (a rule reads the report's number out of it), the reason on a closed report,
 * the note on a hold that was let go (which a receipt looks up again when it shows it), and the sentence of the
 * refund. So does what only the founder reads. What the reporter is emailed about the money is written in the
 * reporter's language (`reportMoneyEmail`, ./person-emails.ts; the area "safety-email-terms").
 */
import { APP_NAME } from "@/lib/home/app-name";
import { say } from "@/lib/home/say";
import { REPORT_REFUSALS, REPORT_TERMS, type ReportTerms } from "./report-sentences";
import { ENGLISH_REPORT, type ReportSaid } from "./report-words";
import { STAND_IN_GIVE_UP_DAYS, STAND_IN_MINUTES, STAND_IN_REPORT_HOURS } from "./stand-in-numbers";

/** The reason's key, as it is written on a report. */
export const STAND_IN = "stand_in";

export { STAND_IN_MINUTES, STAND_IN_REPORT_HOURS };

/**
 * What the app decided about the money of a reported call, as it is written on the report: the customer is not
 * charged; the call is charged as usual; it would have been charged as usual but nothing was left to charge; the
 * customer's bank has disputed the charge and decides it.
 */
export type StandInMoney = "not_charged" | "charged" | "nothing_left" | "with_bank" | "by_hand";

/**
 * How the sentence below begins, up to the report's number. The sentence is kept in the database, in English, and
 * read again from there: so it is written and read with this one beginning, and never changes with a reader's
 * language (plans/171, part 4, piece 4a).
 */
export const STAND_IN_REVIEW_START = "A customer reported that someone else took this call (R-";

/**
 * The sentence written on a payment that waits because of such a report. It is how the money is
 * found again (there is no column for it): by the call, and by this sentence with the report's number.
 */
export const standInReviewReason = (reference: number) => `${STAND_IN_REVIEW_START}${reference}).`;

/**
 * The number of the report a payment waits for, or null when it waits for something else (or for nothing).
 * A payment that was under review already when the report came keeps its own reason after the sentence, so
 * only the beginning is read.
 */
export function standInReferenceOf(reviewReason: string | null | undefined): number | null {
  if (!reviewReason?.startsWith(STAND_IN_REVIEW_START)) return null;
  const found = /^(\d+)\)\./.exec(reviewReason.slice(STAND_IN_REVIEW_START.length));
  return found ? Number(found[1]) : null;
}

/**
 * The reasons written on a closed report of this kind (its note), saved in English.
 * `STAND_IN_CONFIRMED` is staff's earlier decision, from before plans/179: it is only read, where the second
 * report is counted (a report staff confirmed still counts). The app no longer writes it.
 */
export const STAND_IN_CONFIRMED = "Someone else took this call.";
/** Staff compared the pictures by eye (plans/179, decision 10). */
export const STAND_IN_BY_EYE = "Staff compared the pictures by eye: it is her.";
/** The finished record shows that the two never met: the report was let in on a guess, seconds after the call. */
export const STAND_IN_NEVER_TOGETHER = "The call's record shows that the two were never in the call together.";

/** A day as such a reason names it: "26 December 2026", by the clock of UTC. */
const dayOf = (date: Date): string => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(date);
/**
 * The reasons written on a report the host's own check closed by itself (plans/179, part 2, decision 6), saved in
 * English: a face check she passed at the door of a call, or a new ID check with the same ID.
 */
export const passedFaceNote = (hostName: string, at: Date): string => `${hostName} passed a face check before the call on ${dayOf(at)}.`;
export const passedIdNote = (hostName: string, at: Date): string => `${hostName} passed a new ID check on ${dayOf(at)}.`;

/** Added to the thank-you after such a report: what the app decided about the call's money, or `later` while the call's record is not final yet. */
export function standInThanksSaid(said: ReportSaid, money: StandInMoney | "later"): string {
  const { standIn } = said.terms;
  return money === "not_charged" ? standIn.notCharged : money === "charged" ? standIn.charged : money === "nothing_left" ? standIn.nothingLeft : money === "with_bank" ? standIn.withBank : standIn.later;
}

/** What a call's receipt says of such a report, in one reader's language: these sentences of the area "report-terms". */
export type StandInSaid = { standIn: ReportTerms["standIn"]; language: string };

/** The same in English. */
export const ENGLISH_STAND_IN: StandInSaid = { standIn: REPORT_TERMS.standIn, language: "en" };

/**
 * On the call's page, in the receipt of a payment that waits, for one of the call's two people. The host is not
 * told who reported, or why. `held`: the amount on hold, written out, where the receipt says it first
 * ("$50.00 is held. …"): one whole sentence, so that a language can order it as it needs.
 */
export function standInWaitingSaid(said: StandInSaid, viewer: "host" | "customer", held: string | null = null): string {
  const { standIn } = said;
  if (held !== null) return say(viewer === "customer" ? standIn.heldWaitingCustomer : standIn.heldWaitingHost, { amount: held, app: APP_NAME }, said.language);
  return say(viewer === "customer" ? standIn.waitingCustomer : standIn.waitingHost, { app: APP_NAME }, said.language);
}

/** The blanks of the saved notes below: the site's name and the founder's number. */
export const STAND_IN_SAVED_BLANKS = { app: APP_NAME, minutes: String(STAND_IN_MINUTES) };
/** Written on a hold the app let go, as it is SAVED: English. Both people read it on the call's page, where it is looked up (`standInSavedPairs`). */
const LET_GO = say(REPORT_TERMS.standIn.letGoShort, STAND_IN_SAVED_BLANKS, "en");
/**
 * The sentence of the refund, as it is SAVED after the ground the Host Agreement names: English. It is shown as
 * the message that came with the refund, as every reason given with a refund is, and so it stands here and in no area.
 */
const REFUND_SENTENCE = `The customer reported that someone else took this call, and the two were in it together for ${STAND_IN_MINUTES} minutes or less.`;

/**
 * The saved notes a person's screen shows, with the entries of the area "report-terms" they were made from: handed
 * to `saidAgain` (src/lib/home/said-again.ts), with `STAND_IN_SAVED_BLANKS` for their blanks, by the receipt that
 * shows the note, which then says it in the reader's language. What is saved never changes: the note staff's
 * decision wrote before plans/179 is still found.
 */
export const standInSavedPairs = (said: StandInSaid): Array<readonly [english: unknown, said: unknown]> => [
  [
    { letGo: REPORT_TERMS.standIn.letGo, letGoShort: REPORT_TERMS.standIn.letGoShort },
    { letGo: said.standIn.letGo, letGoShort: said.standIn.letGoShort },
  ],
];

/**
 * In English, in the form the code had before plans/171, piece 4g: a text, or a function that fills one. For
 * what is saved, the founder's own pages, the emails, the check scripts and the tests; a person's screen reads
 * the areas in its reader's language. Never listed as an area: it holds functions.
 */
export const STAND_IN_WORDS = {
  /** For everyone who may not choose the reason: not the customer of that call, or never in the room together with the host. */
  notForYou: REPORT_REFUSALS.standInNotForYou,
  /** One such report for each customer and call. */
  already: (reference: number) => say(REPORT_REFUSALS.standInAlready, { reference: String(reference) }, "en"),

  /** More than a day after the call. */
  tooLate: say(REPORT_REFUSALS.standInTooLate, { hours: STAND_IN_REPORT_HOURS }, "en"),

  /** Added to the thank-you after such a report (`standInThanksSaid`). */
  thanks: (money: StandInMoney | "later") => standInThanksSaid(ENGLISH_REPORT, money),

  /** On the call's page, in the receipt of a payment that waits (`standInWaitingSaid`); for the founder's own view, written here. */
  waiting: (viewer: "host" | "customer" | "admin", reference: number) =>
    viewer === "admin" ? `A customer reported that someone else took this call (R-${reference}). The app decides the charge once the call's record is final.` : standInWaitingSaid(ENGLISH_STAND_IN, viewer),

  /** Written on a hold the app let go; both people read it on the call's page. */
  letGo: LET_GO,
  /** Written on a part of a call paid for afterwards that was closed because the call's record did not add up in time. */
  letGoUnclear: "The call's record was not complete in time, so nothing is charged for this part.",
  /** The sentence of the refund, after the ground the Host Agreement names; the customer and the host read it. */
  refundSentence: REFUND_SENTENCE,

  /**
   * Two plain facts on staff's card of such a report (plans/62-stand-in-hosts.md, decision 28b). They only help the
   * person who decides: no line belongs to either number, and nothing follows from them by itself.
   */
  recordPaidBy: (hostName: string, people: number) => `${hostName} was paid by ${people} different ${people === 1 ? "person" : "people"} in the last 90 days.`,
  recordEarlier: (reports: number, hosts: number) =>
    reports === 0 ? "This customer has made no earlier report of this kind." : `This customer has made ${reports} earlier ${reports === 1 ? "report" : "reports"} of this kind, about ${hosts} ${hosts === 1 ? "host" : "hosts"}.`,

  /** Staff's one button, for a host who said no to the face check and was compared by eye (plans/179, decision 10). */
  buttonByEye: "I compared: it is her",
  /** Staff's card: what the app decided about the call's money. */
  money: { not_charged: "Not charged.", charged: "Charged as usual.", nothing_left: "Nothing was left to charge.", with_bank: "The customer's bank has disputed the charge and decides it.", by_hand: "The app could not finish this call's money. Finish it by hand." } satisfies Record<StandInMoney, string>,
  /** Staff's button on such a report once they have finished its money by hand: from then on the host can collect what is hers. */
  buttonFinished: "I finished the money",
  /** The same step where money of the call is still taken: staff say in so many words that it stays taken. */
  buttonStands: "The charge stands",
  /** The heading of staff's list of such reports. */
  byHandHeading: "Money the app could not finish",
  /** The one email to staff when the app could not finish the money of a reported call by itself. */
  byHandSubject: (reference: number) => `Report R-${reference}: the app could not finish the call's money`,
  byHandText: (reference: number, link: string) => `The app could not finish the money of the call in report R-${reference} ("Someone else took my call") by itself: a refund failed, or a step got no answer in ${STAND_IN_GIVE_UP_DAYS} days. Please look at the call's payments and finish it by hand:\n\n${link}`,
} as const;

/** Where one identity check is shown in Stripe's dashboard: in its test area unless Connect runs with a live key. */
export function stripeIdentityUrl(stripeSessionId: string, live: boolean = isLiveKey(process.env.STRIPE_SECRET_KEY)): string {
  return `https://dashboard.stripe.com/${live ? "" : "test/"}identity/verification-sessions/${encodeURIComponent(stripeSessionId)}`;
}

/** Every key that is not a test key is a live one, a restricted live key ("rk_live_…") too: what src/lib/payments/stripe.ts goes by. */
export const isLiveKey = (key: string | undefined): boolean => Boolean(key) && !key!.includes("_test_");
