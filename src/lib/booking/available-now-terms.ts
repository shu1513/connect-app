/**
 * What a host is told about her pay before she takes a call now, which she agrees to by sliding "Available now" on
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3q, rule 3; the area "available-now-terms").
 *
 * For a host who charges, a call now is paid for after the call (plans/85-call-now-pay-after.md, decisions 11 and
 * 18): she carries the loss when the customer's card fails, and the fixed card fee is hers on each payment. The
 * two sentences stand behind the "i" beside the slide, on the website and in the phone apps, so that she can read
 * them before anyone can ask.
 *
 * **An area of its own, holding only such sentences**, so that a round of translating can leave it out until a
 * lawyer has read it. Nothing is written down when she slides it on: no version of these sentences is recorded,
 * and none is changed here. What a term shown in another language means is a question for the lawyer
 * (docs/for-the-lawyer.md, section 116).
 *
 * Only the server says this area: the website's slide and the phone apps are sent its sentences.
 *
 * Sentences only. Imports nothing.
 */
export const AVAILABLE_NOW_TERMS = {
  /** That she carries the loss, and how much at most. */
  payAfterHost: "The customer pays after the call. If their card fails, the call ends and you are not paid for up to about an hour and a quarter of it.",
  /** That the fixed card fee is hers on each payment. */
  payAfterHostFee: "The fixed card fee comes out of your share for each payment. A long call can be more than one payment.",
} as const;

export type AvailableNowTerms = typeof AVAILABLE_NOW_TERMS;
