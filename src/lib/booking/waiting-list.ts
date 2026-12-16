/**
 * What a host is shown about the requests that wait for her answer, gathered once for the
 * website's list (the requests page and the home page) and for the phone app
 * (plans/45-phone-apps/07-a-hosts-requests.md, decision 1).
 *
 * Nothing about a customer whose account is closed, or while either has blocked the other
 * (plans/38, decision 7): closing an account or blocking ends the waiting requests, but that step
 * can fail. Since part 09a of the phone apps (decision 6) such a request, and one of a paused
 * customer, is not on the host's list at all (`waitingForHost` leaves it out). What is asked here
 * stays as a second look, for a block or a closing written down in the instant between the two:
 * such a request is then shown with the name, its time, length and price, and nothing else: no
 * rating, no "ID confirmed", no photo, no note, and not what they wrote when asking.
 */
import "server-only";
import { hostNotesAbout, openAndUnblocked, talkedBefore } from "@/lib/people/contacts";
import { accountsForHost, photosForHost, type HandedAccount } from "@/lib/profiles/photo";
import { averagesFor } from "@/lib/ratings/ratings";
import { verifiedAmong } from "@/lib/safety/identity";
import type { waitingForHost } from "./bookings";

export type Waiting = Awaited<ReturnType<typeof waitingForHost>>;

/** What the host may know about the customer of one waiting request. */
export type WaitingAbout = {
  /** Anything about the customer may be shown: their account is open and neither has blocked the other. */
  known: boolean;
  /** How other hosts have rated them; null when there are too few ratings, or nothing may be shown. */
  rating: Awaited<ReturnType<typeof averagesFor>> extends Map<string, infer Shown> ? Shown : never;
  /** They have passed the identity check. Only a yes or no. */
  idConfirmed: boolean;
  /** What they wrote when asking; empty when they wrote nothing, or nothing may be shown. */
  words: string;
  /** The host's own private note about them, when there is one she may read. */
  note: string | null;
  /** Their photo, only if this host is handed it. */
  photoId: string | null;
  /** The accounts they have connected, by the photo's rule (plans/132); none when nothing may be shown. */
  accounts: HandedAccount[];
  /** How many calls the two have had before, and when the last one began (plans/100): 0 and null when none, or nothing may be shown. */
  callsBefore: number;
  lastCallAt: Date | null;
};

/**
 * The requests grouped by the time asked for, newest first (plans/69-home-page-in-order.md, choice E): the time whose
 * latest request is the newest comes first. The one place that decides the order of the times, for the website's two
 * lists and for the phone app. (Requests sent in the same instant: the sooner call first.)
 *
 * Who stands first INSIDE a time is `regularsFirst` below, which every list that shows people goes through.
 */
export function byTime(waiting: Waiting): Array<[string, Waiting]> {
  const sent = (row: Waiting[number]) => row.booking.requestedAt?.getTime() ?? 0;
  const newestFirst = [...waiting].sort((a, b) => sent(b) - sent(a) || a.booking.startsAt.getTime() - b.booking.startsAt.getTime() || (a.booking.id < b.booking.id ? -1 : 1));
  const groups = new Map<string, Waiting>();
  for (const row of newestFirst) {
    const key = row.booking.startsAt.toISOString();
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  return [...groups];
}

/**
 * Inside one time several people asked for, who stands first (plans/100-regulars-first-on-requests.md, the founder,
 * 7 December 2026): the person who has had the most calls with this host; with the same number (two new people, say),
 * whoever asked first. Only the order: she still accepts whoever she likes.
 *
 * `about` is what `aboutWaiting` answered for these requests, so the number is the one her list shows beside the
 * person, and someone nothing may be shown about counts as new. The groups handed in are left as they were.
 */
export function regularsFirst(groups: Array<[string, Waiting]>, about: Map<string, Pick<WaitingAbout, "callsBefore">>): Array<[string, Waiting]> {
  const calls = (row: Waiting[number]) => about.get(row.booking.id)?.callsBefore ?? 0;
  const sent = (row: Waiting[number]) => row.booking.requestedAt?.getTime() ?? 0;
  return groups.map(([start, rows]) => [start, [...rows].sort((a, b) => calls(b) - calls(a) || sent(a) - sent(b) || (a.booking.id < b.booking.id ? -1 : 1))]);
}

/** How many different times these requests ask for. A time several people asked for counts as one. */
export function timesAskedFor(waiting: Waiting): number {
  return byTime(waiting).length;
}

/**
 * What may be shown about the customer of each of these requests, by the request's id. `waiting`
 * is this host's own list (`waitingForHost`, asked for with her id); what is known about each
 * customer is asked for here, a fixed number of questions however many requests there are.
 */
export async function aboutWaiting(hostId: string, waiting: Waiting, now: Date): Promise<Map<string, WaitingAbout>> {
  const customers = [...new Set(waiting.map((row) => row.booking.customerId))];
  // Whom anything may be shown about: an open account, and no block in either direction.
  const allowed = await openAndUnblocked(hostId, customers);
  const known = customers.filter((id) => allowed.has(id));
  const [ratings, idConfirmed, notes, photoIds, before, accounts] = await Promise.all([
    // How other hosts have rated each of these customers: one question to the database for all of them.
    averagesFor(known, "customer", now),
    verifiedAmong(known),
    // The host's own notes about these customers (plans/32). The lookup asks every rule itself.
    hostNotesAbout(hostId, known),
    // Their photos (plans/35): the ids only, and only of those this host is handed a photo of.
    photosForHost(hostId, known),
    // The calls the two have had before (plans/100): the count the card of a coming call shows too (src/lib/home/customer-details.ts).
    talkedBefore(hostId, known, now),
    // Their connected accounts (plans/132), by the photo's own rule.
    accountsForHost(hostId, known),
  ]);
  // A block, or the closing of an account, may have been written down while the questions above were on their
  // way. So who may be shown is asked once more, last, and everything about a customer is held to that answer:
  // what is handed out is never older than this last look. (A block written down in the instant after it is the
  // same as one made just after the list was read.)
  const still = known.length > 0 ? await openAndUnblocked(hostId, known) : new Set<string>();
  return new Map(
    waiting.map(({ booking }) => {
      const id = booking.customerId;
      const may = allowed.has(id) && still.has(id);
      return [booking.id, { known: may, rating: may ? (ratings.get(id) ?? null) : null, idConfirmed: may && idConfirmed.has(id), words: may ? booking.note : "", note: may ? (notes.get(id) ?? null) : null, photoId: may ? (photoIds.get(id) ?? null) : null, accounts: may ? (accounts.get(id) ?? []) : [], callsBefore: may ? (before.get(id)?.calls ?? 0) : 0, lastCallAt: may ? (before.get(id)?.lastCallAt ?? null) : null }];
    }),
  );
}
