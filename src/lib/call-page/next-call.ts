/**
 * "Next call with …" (plans/157-next-call-first.md): what the screen after a call is made of, read once for the
 * website's page (/calls/[id]/next) and for the phone app. It only reads.
 *
 * The answer is "no" (straight to the call's page), "wait" (the call's record is a second or two away: ask again),
 * or the host's page with the times that can be booked: a member's own times when he has any, otherwise the
 * ordinary ones. Everything about who may book what is asked of the host page's own reading (`gatherHostPage`),
 * so this screen can never offer a time her page would not.
 */
import "server-only";
import { db } from "@/db";
import { openTimes } from "@/lib/booking/bookings";
import { memberOpenTimes } from "@/lib/membership/book";
import { whyOwes } from "@/lib/payments/owing";
import { gatherHostPage, hostProfileFor } from "@/lib/profiles/host-page";
import { nextCallStand } from "./next-call-rules";
import type { CallResults } from "./results";

export async function gatherNextCall(viewer: { id: string }, results: CallResults, asked: { length?: unknown; mlength?: unknown }, now: Date, options: { membership?: boolean } = {}) {
  const { call, role, bookAgain, rating, nextBooked } = results;
  const stand = nextCallStand({
    role,
    bookAgain: bookAgain !== null,
    cancelled: call.cancelledAt !== null,
    // (The call page's own rule for putting "Report" and "Block" in front: plans/153.)
    safetyEnded: call.billing === "host" && call.endedNowBy !== null,
    booked: nextBooked !== null,
    rated: rating?.mine != null,
    rating,
  });
  if (stand === "no" || !bookAgain) return { stand: "no" as const };
  // Somebody who owes for a call cannot ask for or book another (plans/85): the call's page, where he pays, comes first.
  if (await whyOwes(db, viewer.id)) return { stand: "no" as const };
  if (stand === "wait") return { stand: "wait" as const };
  const profile = await hostProfileFor(viewer, bookAgain);
  if (!profile) return { stand: "no" as const };
  const page = await gatherHostPage(viewer, profile, asked, { project: false, kept: false, membership: options.membership });

  // A member of hers: the times he can book with his membership. The length that opens first may have no time
  // left while another has (Astra's point on the plan): the others are looked at before giving up, unless he chose.
  const { memberView, offer } = page;
  if (memberView && page.memberChosen) {
    let chosen = page.memberChosen;
    let times = page.memberTimes;
    if (times.length === 0 && typeof asked.mlength !== "string") {
      for (const minutes of memberView.lengths) {
        if (minutes === chosen) continue;
        const other = await memberOpenTimes(memberView, minutes, now);
        if (other.length > 0) {
          chosen = minutes;
          times = other;
          break;
        }
      }
    }
    if (times.length > 0 || typeof asked.mlength === "string") return { stand: "show" as const, profile, member: { lengths: memberView.lengths, chosen, times }, ordinary: null };
  }
  // The ordinary way, at her price.
  if (offer && page.chosen && offer.takesRequests) {
    let chosen = page.chosen;
    let starts = page.starts;
    if (starts.length === 0 && typeof asked.length !== "string") {
      for (const minutes of offer.lengths) {
        if (minutes === chosen) continue;
        const other = await openTimes(offer, minutes, now);
        if (other.length > 0) {
          chosen = minutes;
          starts = other;
          break;
        }
      }
    }
    if (starts.length > 0 || typeof asked.length === "string") return { stand: "show" as const, profile, member: null, ordinary: { offer, chosen, starts } };
  }
  return { stand: "no" as const };
}
