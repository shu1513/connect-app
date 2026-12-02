"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { accept, BookingError, decline, takeBack } from "@/lib/booking/bookings";
import { CalendarError, momentIn } from "@/lib/booking/calendar";
import { proposeTime } from "@/lib/booking/kept-times";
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
    const [calendar] = await db.select({ timeZone: schema.hostCalendars.timeZone }).from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, user.id));
    // The form says which time zone it showed beside the field. If her calendar has another one now, what she typed
    // would be read as another hour, and proposing cannot be undone: nothing is proposed, and the page comes back fresh.
    if (calendar && calendar.timeZone !== String(formData.get("zone") ?? "")) throw new CalendarError(WAITING_WORDS.proposeZoneChanged);
    await proposeTime({ bookingId: id, hostId: user.id, startsAt: calendar ? momentIn(calendar.timeZone, String(formData.get("start") ?? "")) : null, now: new Date() });
    notice = WAITING_WORDS.proposed;
  } catch (error) {
    notice = problem(error);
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
    notice = !result ? "" : result.outcome === "booked" ? MEMBER_BOOK_WORDS.booked : (result.message ?? MEMBER_BOOK_WORDS.notMade);
  } catch (error) {
    notice = error instanceof BookingError ? error.message : MEMBER_BOOK_WORDS.finishWrong;
    if (!(error instanceof BookingError)) console.error("[membership] could not continue a member's booking", error);
  }
  if (!mine) redirect("/");
  redirect(withNotice(`/bookings/${id}`, notice));
}
