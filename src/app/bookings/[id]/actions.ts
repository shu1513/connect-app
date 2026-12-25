"use server";

import { redirect } from "next/navigation";
import { accept, BookingError, decline, takeBack } from "@/lib/booking/bookings";
import { CalendarError } from "@/lib/booking/calendar";
import { INVITE_REFUSALS } from "@/lib/booking/invite-refusals";
import { inviteAfterRequest, proposeTimes } from "@/lib/booking/proposals";
import { continueMemberBooking } from "@/lib/membership/member-steps";
import { memberBookSaidIn } from "@/lib/membership/book-said";
import type { Language } from "@/lib/home/languages";
import { isRefusal } from "@/lib/home/refusal";
import { viewerLanguage } from "@/lib/language";
import { withNotice } from "@/lib/notice";
import { requireUser } from "@/lib/session";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";
import { backTo } from "./back-to";

// A refusal of proposing or inviting is said in her language: each knows its sentence (the areas
// "proposal-refusals", "invite-refusals", "host-request-refusals", "id-check-refusals", and what a kept time's
// rules refuse a proposal with, "kept-time-refusals").
function problem(error: unknown, language: Language): string {
  if (error instanceof BookingError || error instanceof CalendarError) return refusalSaid(error, language);
  console.error("[bookings] action failed", error);
  return words(language, "request-refusals").wentWrong;
}

/** Where to go back to: the page the button was on (see back-to.ts). */
function origin(formData: FormData, bookingId: string): string {
  return backTo(formData.get("from"), bookingId);
}

/**
 * "Cancel request", the customer's own step. What it has to say travels to the next page in its address, already
 * in the reader's language (plans/171, piece 2i): the home page need not know the request's sentences, and what
 * cancelling is refused with may hold a name or a number, which cannot be said again from finished English.
 */
export async function takeBackAction(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  const language = await viewerLanguage();
  let notice: string;
  try {
    await takeBack({ bookingId: id, customerId: user.id, now: new Date() });
    notice = words(language, "request").takenBack;
  } catch (error) {
    if (!(error instanceof BookingError)) console.error("[bookings] action failed", error);
    notice = error instanceof BookingError ? refusalSaid(error, language) : words(language, "request-refusals").wentWrong;
  }
  // Back to the page the button was on: the home page's list of requests (plans/141), or the request's own page.
  redirect(withNotice(origin(formData, id), notice));
}

/**
 * What accepting or declining is refused with, in the host's language (plans/171, part 3, piece 3k): the refusal's
 * own sentence (the area "host-request-refusals" and the ones it shares), written before it travels to the next
 * page, as for "Cancel request" above.
 */
function answerRefused(error: unknown, language: Language): string {
  if (error instanceof BookingError) return refusalSaid(error, language);
  console.error("[bookings] action failed", error);
  return words(language, "request-refusals").wentWrong;
}

export async function acceptAction(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  let notice: string;
  try {
    await accept({ bookingId: id, hostId: user.id, now: new Date(), live: true });
    notice = words(await viewerLanguage(), "host-requests").accepted;
  } catch (error) {
    notice = answerRefused(error, await viewerLanguage());
  }
  redirect(withNotice(origin(formData, id), notice));
}

export async function declineAction(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  let notice: string;
  try {
    // With her own words, if she added a note (plans/155, rule 30): "Decline" alone works as before.
    const note = formData.get("note");
    await decline({ bookingId: id, hostId: user.id, now: new Date(), note: typeof note === "string" ? note : null });
    notice = words(await viewerLanguage(), "host-requests").declined;
  } catch (error) {
    notice = answerRefused(error, await viewerLanguage());
  }
  redirect(withNotice(origin(formData, id), notice));
}

/**
 * "Propose another time" with every time that works (plans/131-propose-all-free-times.md), sent by the page's
 * script: her open hours are part of it by themselves, and `stretches` are the extra times she marked, each a start
 * and an end as she would type them, read in her calendar's time zone. Sent: she is led to the page the form was
 * on, with the sentence at its top. Refused: the sentence comes back, and what she marked stays.
 */
export async function proposeTimesNow(sent: { id: string; from: string; zone: string; stretches: Array<{ start: string; end: string }>; /** An invitation after a request that ended (plans/155), not an answer to one that waits. */ invite?: boolean; /** Her own words with the times (plans/155, rule 23). */ note?: string }): Promise<{ refused: string }> {
  const user = await requireUser();
  const id = String(sent?.id ?? "");
  const invite = sent?.invite === true;
  try {
    await (invite ? inviteAfterRequest : proposeTimes)({ bookingId: id, hostId: user.id, stretches: Array.isArray(sent?.stretches) ? sent.stretches : [], zone: String(sent?.zone ?? ""), now: new Date(), note: typeof sent?.note === "string" ? sent.note : null });
  } catch (error) {
    const refused = problem(error, await viewerLanguage());
    // Her calendar's zone changed under the form: the page is drawn again, on the clock it has now.
    if (error instanceof CalendarError && isRefusal(error, INVITE_REFUSALS.zoneChanged)) redirect(withNotice(backTo(sent?.from, id), refused));
    return { refused };
  }
  // "Sent. They were told…" in her language (the area "proposal", piece 3p); an invitation's is its own (the area "invite", piece 3o).
  const language = await viewerLanguage();
  redirect(withNotice(backTo(sent?.from, id), invite ? words(language, "invite").sent : words(language, "proposal").sent));
}

/** The same form without the page's script: it can mark nothing, so what is proposed is her open hours alone. */
export async function proposeTimesAction(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  let notice: string;
  const invite = formData.get("invite") === "1";
  try {
    const note = formData.get("note");
    await (invite ? inviteAfterRequest : proposeTimes)({ bookingId: id, hostId: user.id, stretches: [], zone: String(formData.get("zone") ?? ""), now: new Date(), note: typeof note === "string" ? note : null });
    const language = await viewerLanguage();
    notice = invite ? words(language, "invite").sent : words(language, "proposal").sent;
  } catch (error) {
    notice = problem(error, await viewerLanguage());
  }
  redirect(withNotice(origin(formData, id), notice));
}

/**
 * A member's booking that is waiting for its month's payment: the same press again, with the
 * booking's own key and terms, continues from wherever it stopped.
 */
export async function continueMemberAction(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  let notice: string;
  let mine = true;
  try {
    // The booking's own key and terms, for its customer only (src/lib/membership/member-steps.ts, which the phone
    // app's address calls too). Somebody else's booking, and one that is no member's booking, is nothing here.
    const result = await continueMemberBooking({ customer: user, bookingId: id, now: new Date() });
    mine = result !== null;
    // Said in the reader's language before it travels (plans/171, part 4, piece 4c): what the press answered with is
    // English as the booking keeps it, and is looked up here.
    const member = memberBookSaidIn(await viewerLanguage());
    notice = !result ? "" : result.outcome === "booked" ? member.booked : result.message ? member.reason(result.message) : member.notMade;
  } catch (error) {
    const language = await viewerLanguage();
    notice = error instanceof BookingError ? refusalSaid(error, language) : memberBookSaidIn(language).finishWrong;
    if (!(error instanceof BookingError)) console.error("[membership] could not continue a member's booking", error);
  }
  if (!mine) redirect("/");
  // Back to the page the button was on: the home page's list of requests (plans/141), or the request's own page.
  redirect(withNotice(origin(formData, id), notice));
}
