"use server";

import { redirect } from "next/navigation";
import { askForCall, BookingError, requestWithKey } from "@/lib/booking/bookings";
import { hostForMemberByHandle } from "@/lib/membership/access";
import { bookAsMember } from "@/lib/membership/book";
import { hostToBookAsMember } from "@/lib/membership/member-steps";
import { memberBookSaidIn } from "@/lib/membership/book-said";
import { withNotice } from "@/lib/notice";
import { publicProfile } from "@/lib/profiles/profiles";
import { requireUser } from "@/lib/session";
import { viewerLanguage } from "@/lib/language";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";

/** What the request box sends (request-form.tsx). Every part comes from the browser, and is read as such. */
export type RequestAsked = {
  handle: string;
  start: string;
  length: number;
  /** A time this host keeps for the person (plans/56): its id. The start and the length are then read from the kept time itself. */
  kept: string | null;
  /** A proposal of this host's to the person (plans/131): `start` is then the start they chose out of it, and the length is the proposal's own. Left out by a box that was sent none. */
  proposal?: string | null;
  note: string;
  requestKey: string;
  /** What the box showed. If the host has changed either since, nothing is sent. */
  seenPrice: number;
  /** The money the price was shown in (plans/182, part 5). If it is another one by now, nothing is sent. */
  seenCurrency: string;
  seenFreeCancel: number;
  /** Which wording about the card the box showed (a paid call). If it has been changed since, nothing is sent. */
  cardTermsVersion: string | null;
  /** The saved card the box showed as chosen (plans/121-saved-cards.md); null for a card typed now, and for a free call. */
  savedCardId: string | null;
  /** With the person's member time and the rest by card (plans/169): the two parts the box showed. If they have changed since, nothing is sent. */
  part?: { memberMinutes: number; cardCents: number } | null;
};
export type RequestAnswer =
  /**
   * The request is made. With `clientSecret` it waits for its card: the box saves the card typed in it. Without, its own page says how it stands.
   * `sent`: it has reached the host (it waits for her answer, or is booked). False for one that still waits for its
   * card or has ended: a box that leads somewhere else after sending (plans/157-next-call-first.md) only does so then.
   */
  | { ok: true; bookingId: string; clientSecret: string | null; sent: boolean }
  /** `unsure`: it could not be told whether a request was made. The same press may then be tried again, and makes nothing twice. */
  | { ok: false; message: string; unsure: boolean };

/** A request that has reached the host: it waits for her answer, or is booked. */
const reachedHost = (stage: string) => stage === "waiting" || stage === "accepted";

/**
 * A customer asks for a call, from the box under the chosen time (plans/122-book-on-the-calendar.md). It answers
 * the box, and leads nowhere by itself: a refusal is shown where the person is. Pressing the box's button is the
 * agreement about the card (there is no tick box: plans/121-saved-cards.md), so every paid request that arrives
 * here carries it, with the version of the wording the box showed.
 *
 * Its own two sentences are said in the reader's language (plans/171, piece 2g), and so is what booking itself
 * refuses with: each refusal knows its sentence (piece 2h; src/lib/booking/refusal-words.ts).
 */
export async function makeRequest(asked: RequestAsked): Promise<RequestAnswer> {
  const user = await requireUser();
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  const language = await viewerLanguage();
  const said = words(language, "booking");
  // Her page as this person may open it: open to everyone, or hidden and he is her member or invited. (What she
  // offers him is asked again where the request is made: booking/bookings.ts, `offerFor`.)
  const profile = (await publicProfile(text(asked?.handle))) ?? (await hostForMemberByHandle(user.id, text(asked?.handle)));
  const requestKey = text(asked.requestKey);
  if (!profile) {
    // Her page no longer opens for him (she hid it, or his invitation ran out). A request he already made with this
    // key is opened all the same, not denied: the answer to his first press may have been lost on the way.
    const made = await requestWithKey(user.id, requestKey).catch(() => null);
    return made ? { ok: true, bookingId: made.id, clientSecret: null, sent: reachedHost(made.stage) } : { ok: false, message: said.pageGone, unsure: false };
  }

  const kept = typeof asked.kept === "string" ? asked.kept : undefined;
  try {
    const { booking, clientSecret } = await askForCall({
      customer: user,
      hostId: profile.userId,
      startsAt: new Date(text(asked.start)),
      lengthMinutes: Number(asked.length),
      note: text(asked.note),
      requestKey,
      agreedToCardTerms: true,
      seen: { pricePer15Cents: Number(asked.seenPrice), freeCancelMinutes: Number(asked.seenFreeCancel), cardTermsVersion: typeof asked.cardTermsVersion === "string" ? asked.cardTermsVersion : null, currency: text(asked.seenCurrency) },
      ...(kept !== undefined ? { keptTimeId: kept } : {}),
      ...(kept === undefined && typeof asked.proposal === "string" ? { proposalId: asked.proposal } : {}),
      savedCardId: typeof asked.savedCardId === "string" ? asked.savedCardId : null,
      ...(kept === undefined && asked.part && typeof asked.part === "object" ? { withMemberTime: { memberMinutes: Number(asked.part.memberMinutes), cardCents: Number(asked.part.cardCents) } } : {}),
      now: new Date(),
    });
    return { ok: true, bookingId: booking.id, clientSecret: booking.stage === "card" ? clientSecret : null, sent: reachedHost(booking.stage) };
  } catch (error) {
    if (!(error instanceof BookingError)) console.error("[bookings] request failed", error);
    // The request may have been written down before the failure (a paid one's card step is made at Stripe after
    // it, and that can fail with a sentence of its own): then it is opened, not denied. Its page has the card field.
    const looked = await requestWithKey(user.id, requestKey).then(
      (made) => ({ made }),
      () => "could not look" as const,
    );
    if (looked !== "could not look" && looked.made) return { ok: true, bookingId: looked.made.id, clientSecret: null, sent: reachedHost(looked.made.stage) };
    // One of the booking's own refusals, with no request found, says why nothing was sent. After anything else, and
    // whenever it could not even be looked up, it cannot be told from here whether the request was written down
    // (another sending of this same form may be finishing at this moment), so the box does not say that it was not.
    if (error instanceof BookingError && looked !== "could not look") return { ok: false, message: refusalSaid(error, language), unsure: false };
    return { ok: false, message: said.unsure, unsure: true };
  }
}

/** A member books with their membership time, from the summary page. The call is booked at once (or, at the first booking of a month, as soon as the month's payment is taken). */
export async function bookMember(formData: FormData) {
  const user = await requireUser();
  const handle = String(formData.get("handle") ?? "");
  const start = String(formData.get("start") ?? "");
  const length = Number(formData.get("length"));
  // A member reaches a host whose page is hidden, through the membership's own access rules.
  const host = await hostToBookAsMember(user.id, handle);
  if (!host) redirect("/");

  let to: string;
  try {
    const result = await bookAsMember({
      customer: user,
      hostId: host.userId,
      startsAt: new Date(start),
      lengthMinutes: length,
      requestKey: String(formData.get("requestKey") ?? ""),
      seen: { pricePer15Cents: Number(formData.get("seenPrice")), freeCancelMinutes: Number(formData.get("seenFreeCancel")), wordsVersion: typeof formData.get("wordsVersion") === "string" ? String(formData.get("wordsVersion")) : undefined, monthId: typeof formData.get("seenMonth") === "string" ? String(formData.get("seenMonth")) : undefined },
      now: new Date(),
    });
    const page = `/bookings/${result.booking.id}`;
    // Said in the reader's language before it travels (plans/171, part 4, piece 4c): what the press answered with is
    // English as the booking keeps it, and is looked up here.
    const member = memberBookSaidIn(await viewerLanguage());
    to = result.outcome === "booked" ? withNotice(page, member.booked) : result.message ? withNotice(page, member.reason(result.message)) : page;
  } catch (error) {
    const language = await viewerLanguage();
    const message = error instanceof BookingError ? refusalSaid(error, language) : memberBookSaidIn(language).wrong;
    if (!(error instanceof BookingError)) console.error("[membership] a member's booking failed", error);
    to = withNotice(`/@${host.handle}/book?as=member&length=${length}&start=${encodeURIComponent(start)}`, message);
  }
  redirect(to);
}
