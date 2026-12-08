"use server";

import { redirect } from "next/navigation";
import { accept, BookingError, decline, takeBack } from "@/lib/booking/bookings";
import { CalendarError } from "@/lib/booking/calendar";
import { proposeAsTyped } from "@/lib/booking/kept-times";
import { REQUEST_WORDS } from "@/lib/booking/request-words";
import { WAITING_WORDS } from "@/lib/booking/waiting-words";
import { continueMemberBooking } from "@/lib/membership/member-steps";
import { MEMBER_BOOK_WORDS } from "@/lib/membership/member-words";
import { withNotice } from "@/lib/notice";
import { requireUser } from "@/lib/session";
import { backTo } from "./back-to";

function problem(error: unknown): string {
  if (error instanceof BookingError || error instanceof CalendarError) return error.message;
  console.error("[bookings] action failed", error);
  return "Something went wrong. Nothing was changed. Please try again.";
}

/** Where to go back to: the page the button was on (see back-to.ts). */
function origin(formData: FormData, bookingId: string): string {
  return backTo(formData.get("from"), bookingId);
}

export async function takeBackAction(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  let notice: string;
  try {
    await takeBack({ bookingId: id, customerId: user.id, now: new Date() });
    notice = REQUEST_WORDS.takenBack;
  } catch (error) {
    notice = problem(error);
  }
  redirect(withNotice(`/bookings/${id}`, notice));
}

export async function acceptAction(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  let notice: string;
  try {
    await accept({ bookingId: id, hostId: user.id, now: new Date(), live: true });
    notice = WAITING_WORDS.accepted;
  } catch (error) {
    notice = problem(error);
  }
  redirect(withNotice(origin(formData, id), notice));
}

export async function declineAction(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  let notice: string;
  try {
    await decline({ bookingId: id, hostId: user.id, now: new Date() });
    notice = WAITING_WORDS.declined;
  } catch (error) {
    notice = problem(error);
  }
  redirect(withNotice(origin(formData, id), notice));
}

/**
 * The host proposes another time to the person who sent this request (plans/69-home-page-in-order.md, decision 4).
 * The typed day and time are read in her calendar's time zone, as for a time she keeps on her calendar page.
 */
export async function proposeAction(formData: FormData) {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  let notice: string;
  try {
    // What she typed and the time zone the form showed beside the field: read, and refused when her calendar has another zone now, in the one place for it.
    await proposeAsTyped({ bookingId: id, hostId: user.id, start: String(formData.get("start") ?? ""), zone: String(formData.get("zone") ?? ""), now: new Date() });
    notice = WAITING_WORDS.proposed;
  } catch (error) {
    notice = problem(error);
  }
  redirect(withNotice(origin(formData, id), notice));
}

/**
 * The same from the form with the calendar (plans/102-propose-on-a-calendar.md), sent by the page's script. Proposed:
 * she is sent to the page the form was on (`backTo`, the box over the calendar included), with the same sentence as
 * above. Refused: the sentence comes back and the page stays as it is, so the calendar is still open with the time
 * she chose.
 */
export async function proposeNow(sent: { id: string; from: string; start: string; zone: string }): Promise<{ refused: string }> {
  const user = await requireUser();
  const id = String(sent?.id ?? "");
  try {
    await proposeAsTyped({ bookingId: id, hostId: user.id, start: String(sent?.start ?? ""), zone: String(sent?.zone ?? ""), now: new Date() });
  } catch (error) {
    const refused = problem(error);
    // Her calendar has another time zone than the form named: every press from that form would be refused again, so
    // the page is drawn anew, with the new zone and an empty form, and says so at its top.
    if (refused === WAITING_WORDS.proposeZoneChanged) redirect(withNotice(backTo(sent?.from, id), refused));
    return { refused };
  }
  redirect(withNotice(backTo(sent?.from, id), WAITING_WORDS.proposed));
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
    notice = !result ? "" : result.outcome === "booked" ? MEMBER_BOOK_WORDS.booked : (result.message ?? MEMBER_BOOK_WORDS.notMade);
  } catch (error) {
    notice = error instanceof BookingError ? error.message : MEMBER_BOOK_WORDS.finishWrong;
    if (!(error instanceof BookingError)) console.error("[membership] could not continue a member's booking", error);
  }
  if (!mine) redirect("/");
  redirect(withNotice(`/bookings/${id}`, notice));
}
