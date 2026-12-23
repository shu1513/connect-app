/**
 * What a host is shown about the customers of the calls she hosts, on the home page
 * (plans/38-host-home-page.md).
 *
 * Who gets what is decided here, on the server, and nowhere else: the details are made for the
 * calls the database says this person hosts, and only those calls are in the answer. How a row
 * looks ("You host this call") never decides it.
 *
 * Nothing at all about a customer while either has blocked the other, or once the customer's
 * account is closed or paused: such a call can still be on the list (a block, and a pause, cancel
 * only calls that have not started). The rule of the request's own page
 * (plans/45-phone-apps/09a-what-is-built-put-right.md, decision 6): the two must be able to act,
 * with the host's own pause set aside, so that a paused host keeps what is hers while her pause
 * is the only thing in the way. Nothing for a call made by a check script either.
 *
 * Every field read about a customer is named. Never their email, the name from their ID check,
 * their card, or anything another host knows about them.
 *
 * A fixed number of questions to the database, however many calls; none for someone who hosts none.
 */
import { and, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { latestOf, newestCallNotes } from "@/lib/people/call-notes";
import { hostNotesAbout, talkedBefore } from "@/lib/people/contacts";
import { accountsForHost, photosForHost, photosOf, type HandedAccount } from "@/lib/profiles/photo";
import { verifiedAmong } from "@/lib/safety/identity";
import { mayActWith } from "@/lib/safety/may-act";
import type { CustomerDetails } from "./rules";

export type AboutCall = { details: CustomerDetails; /** The customer's photo, when this host is handed one. */ photoId: string | null; /** The accounts the customer has connected, by the photo's rule (plans/132). */ accounts: HandedAccount[] };

export async function customerDetailsFor(hostId: string, calls: Array<{ id: string; hostId: string; customerId: string }>, now: Date): Promise<Map<string, AboutCall>> {
  const about = new Map<string, AboutCall>();
  const hosted = calls.filter((call) => call.hostId === hostId && call.customerId !== hostId);
  if (hosted.length === 0) return about;

  // The request each call came from: what the customer wrote, and whether the call is a real one.
  const bookings = await db
    .select({ callId: schema.bookings.callId, words: schema.bookings.note, source: schema.bookings.source })
    .from(schema.bookings)
    .where(
      and(
        eq(schema.bookings.hostId, hostId),
        inArray(
          schema.bookings.callId,
          hosted.map((call) => call.id),
        ),
      ),
    );
  const bookingOf = new Map(bookings.map((booking) => [booking.callId, booking]));
  const real = hosted.filter((call) => {
    const booking = bookingOf.get(call.id);
    return booking && booking.source !== "admin";
  });
  // The whole of it hangs on this: the customer's account open and not paused, and no block in either direction.
  // (The host's own pause is set aside: for a host who is not paused that changes nothing.)
  const allowed = await mayActWith(
    hostId,
    real.map((call) => call.customerId),
    undefined,
    { ownPauseAside: true },
  );
  const shown = real.filter((call) => allowed.has(call.customerId));
  if (shown.length === 0) return about;
  const customers = [...new Set(shown.map((call) => call.customerId))];

  const [idConfirmed, members, before, notes, callNotes, photos, accounts, own] = await Promise.all([
    verifiedAmong(customers),
    // "Your member": a month is held or running. Not an invitation, a pause or a failed payment.
    db
      .select({ customerId: schema.memberships.customerId })
      .from(schema.memberships)
      .where(and(eq(schema.memberships.hostId, hostId), inArray(schema.memberships.customerId, customers), eq(schema.memberships.status, "active"))),
    talkedBefore(hostId, customers, now),
    // The note and the photo each go through their own shared rule as well, which asks more than this file does.
    hostNotesAbout(hostId, customers),
    newestCallNotes(hostId, customers),
    photosForHost(hostId, customers),
    accountsForHost(hostId, customers),
    // Her own photo, to stand beside the customer's (plans/164-we-talked.md, rule 3).
    photosOf([hostId]),
  ]);
  const member = new Set(members.map((row) => row.customerId));

  for (const call of shown) {
    const talked = before.get(call.customerId);
    about.set(call.id, {
      details: {
        words: bookingOf.get(call.id)?.words.trim() ?? "",
        idConfirmed: idConfirmed.has(call.customerId),
        member: member.has(call.customerId),
        callsBefore: talked?.calls ?? 0,
        lastCallAt: talked?.lastCallAt.toISOString() ?? null,
        firstCallAt: talked?.firstCallAt.toISOString() ?? null,
        personId: talked && talked.hosted > 0 ? call.customerId : null,
        ownPhotoId: own.get(hostId) ?? null,
        note: notes.get(call.customerId) ?? null,
        latestNote: latestOf(callNotes.get(call.customerId), notes.get(call.customerId)),
      },
      photoId: photos.get(call.customerId) ?? null,
      accounts: accounts.get(call.customerId) ?? [],
    });
  }
  return about;
}
