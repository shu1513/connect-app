/**
 * The row "Sam asked for a refund" on a host's home page (the founder, 24 December 2026): before it, she learned of
 * a refund request only from one email and a notice on her phone, and her home page showed nothing.
 *
 * One row for each request she can answer right now, right under "Requests for you". Pressed whole, it opens the
 * call's page at the request. It stays for as long as she can still do something about the request, also after the
 * time to answer has passed (the founder's choice): the customer is still waiting. Only the line "Answer by" goes
 * then.
 *
 * Plain words and plain sorting: no database, nothing from outside this folder (the phone apps read this file).
 */

/** A request she can answer now. Moments as the website and the apps are sent them. */
export type RefundRow = {
  callId: string;
  /** The customer's name. */
  name: string;
  /** When the call began: the row says its day. */
  startsAt: string;
  askedAt: string;
  /** Until when an answer still decides what is charged. Null when there is no such time, or it has passed. */
  answerBy: string | null;
};

export const REFUND_ROW_WORDS = {
  /** The bold beginning of the row. As her email and the box on the call's page say it. */
  lead: (name: string) => `${name} asked for a refund`,
  /** After the call's day: "Dec 24 call". */
  call: " call",
  /** Before the time: "Answer by Dec 25, 11:02 AM". No word about what happens after it (the founder: that invited her to wait). */
  answerBy: "Answer by ",
};

/**
 * The rows in the page's order: the ones with a time to answer by first, the soonest first; then the ones without,
 * the request that has waited longest first.
 */
export function refundRowsInOrder(rows: RefundRow[]): RefundRow[] {
  const at = (moment: string) => new Date(moment).getTime();
  return [...rows].sort((a, b) => {
    if (a.answerBy && b.answerBy) return at(a.answerBy) - at(b.answerBy) || at(a.askedAt) - at(b.askedAt);
    if (a.answerBy || b.answerBy) return a.answerBy ? -1 : 1;
    return at(a.askedAt) - at(b.askedAt);
  });
}
