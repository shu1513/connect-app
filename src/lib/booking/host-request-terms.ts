/**
 * What a HOST is asked before she accepts a request for a call: the question that names the call's length, its
 * time and its price (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3o; the area
 * "host-request-terms").
 *
 * She agrees to it with a press: in the phone apps the question stands in a box and "Accept" answers it (a touch
 * by mistake would make a commitment). So it is an area of its own whose name ends in "-terms": a round of
 * translating can leave it out until a lawyer has read it. Only the server says it; the phone apps are sent the
 * finished question. Nothing is recorded with the press but the accepted request itself.
 *
 * The buttons are not here, because each stands once: "Accept" (the area "more-time") and "Not now" (the area
 * "app").
 *
 * Sentences only. "<when></when>": the call's time, which the reader's own device writes. The function that picks
 * and fills one is `acceptSureParts`, below.
 */
import { sentenceParts, type SentencePart } from "@/lib/home/sentence-parts";

export const HOST_REQUEST_TERMS = {
  /** `price`: what the customer pays for the call, "$40.00". */
  acceptSure: "Accept a {minutes, plural, one {#-minute} other {#-minute}} call on <when></when> for {price}?",
  /** The same for a request with nothing to pay. */
  acceptSureFree: "Accept a {minutes, plural, one {#-minute} other {#-minute}} call on <when></when>, for free?",
  /** The same for a call now that has no length and is paid for after the call (plans/85-call-now-pay-after.md). `perHour`: her price per hour, "$100.00" (plans/194, part 5). */
  acceptSurePayAfter: "Accept a call with no fixed length on <when></when>, at {perHour} per hour?",
} as const;

export type HostRequestTerms = typeof HOST_REQUEST_TERMS;

/**
 * The question in parts: the words, and the call's time for the phone to write. `price`: the amount as it is
 * written, or null for a request with nothing to pay. `per15`: for a call with no length, its price per 15
 * minutes; the question then names no length and no total. Which sentence it is is decided by these, never by a
 * word in a finished text.
 */
export function acceptSureParts(terms: HostRequestTerms, call: { minutes: number; startsAt: string; price: string | null; /** For a call with no length: her price per hour, written out. */ perHour: string | null }, language: string): SentencePart[] {
  const moments = { when: call.startsAt };
  if (call.perHour !== null) return sentenceParts(terms.acceptSurePayAfter, { perHour: call.perHour }, moments, language);
  if (call.price === null) return sentenceParts(terms.acceptSureFree, { minutes: call.minutes }, moments, language);
  return sentenceParts(terms.acceptSure, { minutes: call.minutes, price: call.price }, moments, language);
}
