/**
 * The sentences of the report "Someone else took my call" (plans/62-stand-in-hosts.md, part 1).
 * No database, nothing of the server: one set for the website and for the phone app, which is
 * sent them.
 *
 * This one reason holds the customer's money while Connect looks into it. It is the one exception
 * to "a report is about safety, not about money" (plans/57-a-report-is-not-about-money.md).
 */

/** The reason's key, as it is written on a report. */
import { APP_NAME } from "@/lib/home/app-name";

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

export const STAND_IN_WORDS = {
  /** For everyone who may not choose the reason: not the customer of that call, or never in the room together with the host. */
  notForYou: "This reason is for a call you were in together with the host.",
  /** One such report for each customer and call. */
  already: (reference: number) => `You have already told us that someone else took this call. Your report is R-${reference}.`,

  /**
   * Added to the thank-you after such a report. `waits`: money of the call is on hold and now waits for staff.
   * `taken`: money of the call was taken before the report (or was on its way), and stays taken until staff decide.
   * Where some was taken, that is what is said: the part still on hold waits all the same.
   */
  thanks: (money: { waits: boolean; taken: boolean }) =>
    money.taken
      ? "This call was already charged. If we find that someone else took it, you get the money back. We will email you what we found."
      : money.waits
        ? "You are not charged for this call while we look into it. We will email you what we found."
        : "We will email you what we found.",

  /** On the call's page, in the receipt of a payment that waits. The host is not told who reported, or why. */
  waiting: (viewer: "host" | "customer" | "admin", reference: number) =>
    viewer === "customer"
      ? `You told us that someone else took this call. Nothing is charged while ${APP_NAME} looks into it.`
      : viewer === "host"
        ? `${APP_NAME} is looking into this call. Nothing is charged or paid until that is decided.`
        : `A customer reported that someone else took this call (R-${reference}). Nothing is charged until that report is decided.`,

  /** Written on a hold that staff let go; both people read it on the call's page. */
  letGo: `${APP_NAME} looked into this call and found that someone other than the host took it. Nothing is charged.`,
  /** The founder's own sentence of the refund, after the ground the Host Agreement names; the customer and the host read it. */
  refundSentence: `${APP_NAME} found that someone other than the host took this call.`,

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
