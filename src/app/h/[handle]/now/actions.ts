"use server";

import { askNow, BookingError, requestWithKey } from "@/lib/booking/bookings";
import { endedInBoxFor } from "@/lib/booking/now-said";
import { viewerLanguage } from "@/lib/language";
import { publicProfile } from "@/lib/profiles/profiles";
import { requireUser } from "@/lib/session";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";

/** What the box under "Available now" sends (now-box.tsx, request-form.tsx). Every part comes from the browser, and is read as such. */
export type NowAsked = {
  handle: string;
  /** The length chosen, for a host who does not charge; null for a call that is paid for afterwards, which has none (plans/85). */
  length: number | null;
  requestKey: string;
  /** What the box showed. If the host has changed her price since, nothing is sent. */
  seenPrice: number;
  /** The money the price was shown in (plans/182, part 5). If it is another one by now, nothing is sent. */
  seenCurrency: string;
  /** Which wording about the card the box showed (a call that costs something). If it has been changed since, nothing is sent. */
  cardTermsVersion: string | null;
  /** The saved card the box showed as chosen; null for a card typed now, and for a free call. */
  savedCardId: string | null;
};
export type NowAnswer =
  /**
   * The request is made. With `clientSecret` it waits for its card: the box saves the card typed in it, or, with
   * `approve`, shows the bank's own window for the saved card it was asked for with. Without, its own page says
   * how it stands (for a request that was sent: the wait for the host's answer).
   */
  | { ok: true; bookingId: string; clientSecret: string | null; approve?: boolean }
  /** `unsure`: it could not be told whether a request was made. The same press may then be tried again, and makes nothing twice. */
  | { ok: false; message: string; unsure: boolean };

/**
 * A customer asks a host who is available now for a call right away, from the box under "Available now" on her
 * page (plans/151-call-now-starts-at-accept.md, part 5). It answers the box, and leads nowhere by itself: a refusal
 * is shown where the person is. Pressing the box's button is the agreement about the card (there is no tick box),
 * so every request that arrives here carries it, with the version of the wording the box showed.
 *
 * What it answers with is said in the reader's language (plans/171, piece 2j): a refusal by its own sentence
 * (`refusalSaid`: one of booking's that is not moved yet is shown as it comes, in English), and the reason a
 * request ended with, which is kept in English, by the sentence the box has for it.
 */
export async function makeNowRequest(asked: NowAsked): Promise<NowAnswer> {
  const user = await requireUser();
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  const profile = await publicProfile(text(asked?.handle));
  const language = await viewerLanguage();
  // (The request box under a chosen time says the same when her page is gone: the area "booking".)
  if (!profile) return { ok: false, message: words(language, "booking").pageGone, unsure: false };
  const UNSURE = words(language, "call-now").unsure;

  const requestKey = text(asked.requestKey);
  const length = Number(asked.length);
  const withSaved = typeof asked.savedCardId === "string";
  try {
    const { booking, clientSecret } = await askNow({
      customer: user,
      hostId: profile.userId,
      // No length is sent for a call that is paid for afterwards (plans/85); `askNow` ignores one then.
      lengthMinutes: Number.isInteger(length) && length > 0 ? length : undefined,
      requestKey,
      agreedToCardTerms: true,
      seen: { pricePer15Cents: Number(asked.seenPrice), currency: typeof asked.seenCurrency === "string" ? asked.seenCurrency : "", ...(typeof asked.cardTermsVersion === "string" ? { cardTermsVersion: asked.cardTermsVersion } : {}) },
      savedCardId: withSaved ? asked.savedCardId : null,
      now: new Date(),
    });
    // It ended at its card (a prepaid card, a card that still owes, the host gone meanwhile): said in the box.
    if (booking.stage !== "card" && booking.stage !== "waiting" && booking.stage !== "accepted") return { ok: false, message: endedInBoxFor(booking.endedReason, language), unsure: false };
    return { ok: true, bookingId: booking.id, clientSecret: booking.stage === "card" ? clientSecret : null, approve: booking.stage === "card" && Boolean(booking.stripePaymentMethodId) };
  } catch (error) {
    if (!(error instanceof BookingError)) console.error("[bookings] instant request failed", error);
    // The request may have been written down before the failure, as for a booked request (book/actions.ts).
    const looked = await requestWithKey(user.id, requestKey).then(
      (made) => ({ made }),
      () => "could not look" as const,
    );
    if (looked === "could not look") return { ok: false, message: UNSURE, unsure: true };
    const made = looked.made;
    if (!made) return error instanceof BookingError ? { ok: false, message: refusalSaid(error, language), unsure: false } : { ok: false, message: UNSURE, unsure: true };
    // Sent after all: its page shows the wait for the host's answer.
    if (made.stage === "waiting" || made.stage === "accepted") return { ok: true, bookingId: made.id, clientSecret: null };
    // Ended (the bank said no to the saved card, say): the reason, in the box.
    if (made.stage !== "card") return { ok: false, message: error instanceof BookingError ? refusalSaid(error, language) : endedInBoxFor(made.endedReason, language), unsure: false };
    // Still at its card. With a saved card the same press asks the same question again; with a card typed now its
    // own page has the card field.
    if (made.stripePaymentMethodId) return { ok: false, message: error instanceof BookingError ? refusalSaid(error, language) : UNSURE, unsure: true };
    return { ok: true, bookingId: made.id, clientSecret: null };
  }
}
