/**
 * The sentences of the report "Someone else took my call" (plans/62-stand-in-hosts.md, part 1).
 * No database, nothing of the server: one set for the website and for the phone app, which is
 * sent them.
 *
 * This one reason holds the customer's money while Connect looks into it. It is the one exception
 * to "a report is about safety, not about money" (plans/57-a-report-is-not-about-money.md).
 *
 * What a person reads stands in the areas "report-terms" and "report-refusals" (./report-sentences.ts;
 * plans/171-the-app-in-your-language/04-everything-else.md, piece 4g), and the functions here pick and fill it in
 * the reader's language. What is SAVED is written here and stays English, byte for byte, whoever reads: the
 * sentence on a payment that waits (a rule reads the report's number out of it), staff's two decisions on a
 * closed report, the note on a hold that staff let go (which a receipt looks up again when it shows it), and the
 * sentence of the refund. So does what only the founder reads, and the three emails (emails are part 5 of that plan).
 */
import { APP_NAME } from "@/lib/home/app-name";
import { say } from "@/lib/home/say";
import { REPORT_REFUSALS, REPORT_TERMS, type ReportTerms } from "./report-sentences";
import { ENGLISH_REPORT, type ReportSaid } from "./report-words";

/** The reason's key, as it is written on a report. */
export const STAND_IN = "stand_in";

/**
 * How the sentence below begins, up to the report's number. The sentence is kept in the database, in English, and
 * read again from there: so it is written and read with this one beginning, and never changes with a reader's
 * language (plans/171, part 4, piece 4a).
 */
const STAND_IN_REVIEW_START = "A customer reported that someone else took this call (R-";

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
 * Staff's two decisions, as they are written on the closed report (its note). The first is read
 * again where the second report is counted: a report staff confirmed still counts toward the pause.
 */
export const STAND_IN_CONFIRMED = "Someone else took this call.";
export const STAND_IN_NOT_CONFIRMED = "The host took this call.";

/**
 * Added to the thank-you after such a report. `waits`: money of the call is on hold and now waits for staff.
 * `taken`: money of the call was taken before the report (or was on its way), and stays taken until staff decide.
 * Where some was taken, that is what is said: the part still on hold waits all the same.
 */
export function standInThanksSaid(said: ReportSaid, money: { waits: boolean; taken: boolean }): string {
  const { standIn } = said.terms;
  return money.taken ? standIn.taken : money.waits ? standIn.waits : standIn.email;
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

/** Written on a hold that staff let go, as it is SAVED: English, whoever pressed. Both people read it on the call's page, where it is looked up (`standInSavedPairs`). */
const LET_GO = say(REPORT_TERMS.standIn.letGo, { app: APP_NAME }, "en");
/**
 * The founder's own sentence of the refund, as it is SAVED after the ground the Host Agreement names: English. It
 * is shown as the message that came with the refund, as every reason the founder gives with a refund is, and so
 * it stands here and in no area.
 */
const REFUND_SENTENCE = `${APP_NAME} found that someone other than the host took this call.`;

/**
 * The saved note a person's screen shows, with the entry of the area "report-terms" it was made from: handed to
 * `saidAgain` (src/lib/home/said-again.ts), with the site's name for its blank, by the receipt that shows the
 * note, which then says it in the reader's language. What is saved never changes.
 */
export const standInSavedPairs = (said: StandInSaid): Array<readonly [english: unknown, said: unknown]> => [[{ letGo: REPORT_TERMS.standIn.letGo }, { letGo: said.standIn.letGo }]];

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

  /** Added to the thank-you after such a report (`standInThanksSaid`). */
  thanks: (money: { waits: boolean; taken: boolean }) => standInThanksSaid(ENGLISH_REPORT, money),

  /** On the call's page, in the receipt of a payment that waits (`standInWaitingSaid`); for the founder's own view, written here. */
  waiting: (viewer: "host" | "customer" | "admin", reference: number) =>
    viewer === "admin" ? `A customer reported that someone else took this call (R-${reference}). Nothing is charged until that report is decided.` : standInWaitingSaid(ENGLISH_STAND_IN, viewer),

  /** Written on a hold that staff let go; both people read it on the call's page. */
  letGo: LET_GO,
  /** The founder's own sentence of the refund, after the ground the Host Agreement names; the customer and the host read it. */
  refundSentence: REFUND_SENTENCE,

  // plans/171, part 5.
  /** What the reporter is emailed when staff have decided. */
  emailConfirmed: "We looked into it. You are not charged for this call. If it was already charged, the money is on its way back to you.",
  emailCharged: "We looked into it. This call is charged as usual.",
  /** Staff found it was the host, but the money had been let go meanwhile (nobody decided in time). */
  emailNothingLeft: "We looked into it. Nothing is charged for this call.",

  /**
   * Two plain facts on staff's card of such a report (plans/62-stand-in-hosts.md, decision 28b). They only help the
   * person who decides: no line belongs to either number, and nothing follows from them by itself.
   */
  recordPaidBy: (hostName: string, people: number) => `${hostName} was paid by ${people} different ${people === 1 ? "person" : "people"} in the last 90 days.`,
  recordEarlier: (reports: number, hosts: number) =>
    reports === 0 ? "This customer has made no earlier report of this kind." : `This customer has made ${reports} earlier ${reports === 1 ? "report" : "reports"} of this kind, about ${hosts} ${hosts === 1 ? "host" : "hosts"}.`,

  /** Staff's two buttons. */
  buttonConfirmed: "Someone else took this call",
  buttonNotConfirmed: "The host took this call",
} as const;

/** Where one identity check is shown in Stripe's dashboard: in its test area unless Connect runs with a live key. */
export function stripeIdentityUrl(stripeSessionId: string, live: boolean = isLiveKey(process.env.STRIPE_SECRET_KEY)): string {
  return `https://dashboard.stripe.com/${live ? "" : "test/"}identity/verification-sessions/${encodeURIComponent(stripeSessionId)}`;
}

/** Every key that is not a test key is a live one, a restricted live key ("rk_live_…") too: what src/lib/payments/stripe.ts goes by. */
export const isLiveKey = (key: string | undefined): boolean => Boolean(key) && !key!.includes("_test_");
