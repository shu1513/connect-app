/**
 * What the page of one request for a call shows, gathered once for the website's page and for the
 * phone app (plans/45-phone-apps/06-asking-for-a-call.md): the request, which of its two people
 * is looking, and what that person may know about the other.
 */
import { openPhotosOf } from "@/lib/profiles/photo";
import { publicProfile } from "@/lib/profiles/profiles";
import { isBlockedEitherWay } from "@/lib/safety/block-check";
import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { hostNoteAbout } from "@/lib/people/contacts";
import { stripe } from "@/lib/payments/stripe";
import { accountsForHost, photosForHost, type HandedAccount } from "@/lib/profiles/photo";
import { averageFor } from "@/lib/ratings/ratings";
import { identityState } from "@/lib/safety/identity";
import { mayStillAct } from "@/lib/safety/may-act";
import type { Booking } from "@/db/schema";
import { REQUEST_PAGE_WORDS } from "@/lib/home/request-words";
import { ENGLISH_BOOK, tooSoonKeptSaid, tooSoonSaid, type BookSaid } from "./book-words";
import { bookingFor, cardStepOf } from "./bookings";
import { cardStepOpen, keptBookableUntil, latestRequestAt, LIMITS, SHORTEST_NOTICE_MINUTES } from "./rules";
import { keptTimeOver } from "./kept-times";

type Found = NonNullable<Awaited<ReturnType<typeof bookingFor>>>;

export type RequestPage = Found & {
  /** A booking a member made with their membership time. */
  byMember: boolean;
  /** A founder's test call. */
  testCall: boolean;
  paid: boolean;
  /** The other person, as the one looking knows them: a host by the name on their page. */
  otherName: string | undefined;
  /** The host's page, if they have one. */
  hostHandle: string | null;
  /**
   * For the host deciding: how other hosts have rated this customer; null for the customer, and for a test call.
   * `showRating`, the ID mark and the photo below are for two people who may still act, and for nobody else
   * (plans/45-phone-apps/11-available-now.md, decision 5a): with an account paused or closed, or a block between
   * the two, the host is shown none of the three, also in the moments before such a request is tidied away.
   */
  customerRating: Awaited<ReturnType<typeof averageFor>> | null;
  showRating: boolean;
  /** For the host: the customer has passed the identity check. Only a yes or no. */
  idConfirmed: boolean;
  /** For the host: their own private note about this customer. */
  note: Awaited<ReturnType<typeof hostNoteAbout>> | null;
  /** For the host: the customer's photo, only if this host is handed it. */
  customerPhotoId: string | null;
  /** For the host: the accounts the customer has connected, by the photo's rule (plans/132). */
  customerAccounts: HandedAccount[];
  /** For the customer: the picture on the host's page, while her page is open to everyone (plans/120, decision 28). */
  hostPhotoId: string | null;
  /**
   * For the customer: the host's page is open to everyone right now. Her page then offers "Report this page" and
   * "Block", so a request that has not become a call does not repeat them (plans/120, decision 29).
   */
  hostPageOpen: boolean;
  /**
   * For the customer of a request at its card step for a time the host kept (plans/56): the kept time is over
   * (she removed it, or its start has passed), so saving a card would book nothing.
   */
  keptOver: boolean;
  /** For the host: the kept time is one of the times she proposed (`stageWords`). */
  keptProposed: boolean;
  /**
   * For the customer at the card step (plans/101-booking-on-short-notice.md): until when the card can be entered,
   * and, when the time has meanwhile become too close to ask for, the sentence that says so. Null otherwise.
   */
  cardClock: CardClock | null;
};

export type CardClock = { until: Date; tooSoon: string | null };

/**
 * The card step of a request, by the clock. A customer has 30 minutes to enter a card, but never longer than the
 * time can be asked for at all: the host's shortest notice before the start, and 10 minutes for a time she keeps
 * for him. Past that moment, while the 30 minutes still run, the reason is said at once ("too soon"), only to a
 * person who may still act with her: whoever may not reads what the page says for them anyway. It stays the reason
 * once the time has started: a card entered then could send nothing either. A call asked for "now" has no start
 * to be too close to.
 *
 * `said`: the request box's words in the reader's language (plans/171, piece 2i): the sentence is the box's own.
 */
export async function cardClockOf(booking: Pick<Booking, "hostId" | "customerId" | "createdAt" | "startsAt" | "source" | "keptTimeId">, hostName: string, now: Date, said: BookSaid = ENGLISH_BOOK): Promise<CardClock> {
  const byCard = new Date(booking.createdAt.getTime() + LIMITS.cardStepMinutes * 60_000);
  if (booking.source === "now") return { until: byCard, tooSoon: null };
  const [calendar] = booking.keptTimeId ? [] : await db.select({ noticeMinutes: schema.hostCalendars.noticeMinutes }).from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, booking.hostId));
  const noticeMinutes = calendar?.noticeMinutes ?? SHORTEST_NOTICE_MINUTES;
  const askUntil = booking.keptTimeId ? keptBookableUntil({ startsAt: booking.startsAt }) : latestRequestAt({ startsAt: booking.startsAt, noticeMinutes });
  const tooClose = now > askUntil && cardStepOpen(booking.createdAt, now) && (await mayStillAct(booking.hostId, booking.customerId));
  return { until: askUntil < byCard ? askUntil : byCard, tooSoon: tooClose ? (booking.keptTimeId ? tooSoonKeptSaid(said) : tooSoonSaid(said, hostName, noticeMinutes)) : null };
}

/**
 * The request, for one of its two people; null for anyone else, and for a host who was never sent it.
 *
 * `said`: the reader's words, for the one sentence that is made here (a time that has become too close, at the
 * card step): the request box's, and "This host" for a host whose name cannot be read (plans/171, piece 2i).
 */
export async function gatherRequest(userId: string, bookingId: string, now: Date, said: { book: BookSaid; thisHost: string } = { book: ENGLISH_BOOK, thisHost: REQUEST_PAGE_WORDS.thisHost }): Promise<RequestPage | null> {
  const found = await bookingFor(bookingId, userId);
  if (!found) return null;
  const { booking, role } = found;
  // A host never sees a request that was not sent to them: one still at the card step, or given up there.
  const testCall = booking.source === "admin";
  if (role === "host" && (booking.stage === "card" || (!booking.requestedAt && !testCall))) return null;
  // Nor a member's booking that was never made (it reserved nothing of hers).
  const byMember = booking.source === "member";
  if (role === "host" && byMember && !booking.callId) return null;

  const [other] = await db
    .select({ name: schema.user.name })
    .from(schema.user)
    .where(eq(schema.user.id, role === "host" ? booking.customerId : booking.hostId));
  const [profile] = await db.select({ handle: schema.hostProfiles.handle, displayName: schema.hostProfiles.displayName }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, booking.hostId));
  // For the host deciding: how other hosts have rated this customer, and the host's own private note about them.
  // The rating, the ID mark and the photo only while the two may still act: the one rule of may-act.ts, as on the lists.
  const mayAct = role === "host" && (await mayStillAct(booking.hostId, booking.customerId));
  const showRating = mayAct && !testCall;
  // With a block between the two, the customer's page of the request leads nowhere: no picture, and its own
  // "Report" and "Block" stay (plans/120, decisions 28 and 29).
  const apart = role === "customer" && (await isBlockedEitherWay(booking.customerId, booking.hostId));
  return {
    booking,
    role,
    byMember,
    testCall,
    paid: booking.totalCents > 0,
    otherName: role === "host" ? other?.name : (profile?.displayName ?? other?.name),
    hostHandle: profile?.handle ?? null,
    showRating,
    customerRating: showRating ? await averageFor(booking.customerId, "customer", now) : null,
    idConfirmed: showRating && (await identityState(booking.customerId)).passed,
    note: role === "host" ? await hostNoteAbout(booking.hostId, booking.customerId) : null,
    // The id only, and only if this host is handed that photo: a host who was blocked, or a founder's test call,
    // learns nothing about it here.
    // (Since plans/98 a host is also handed the photo of someone who follows her; on a test call it stays out all the same.)
    customerPhotoId: showRating ? ((await photosForHost(booking.hostId, [booking.customerId])).get(booking.customerId) ?? null) : null,
    customerAccounts: showRating ? ((await accountsForHost(booking.hostId, [booking.customerId])).get(booking.customerId) ?? []) : [],
    hostPageOpen: role === "customer" && profile && !apart ? (await publicProfile(profile.handle)) !== null : false,
    hostPhotoId: role === "customer" && profile && !apart ? ((await openPhotosOf([booking.hostId])).get(booking.hostId) ?? null) : null,
    keptOver: role === "customer" && booking.stage === "card" && booking.keptTimeId !== null && (await keptTimeOver(booking.keptTimeId, now)),
    keptProposed: role === "host" && booking.keptTimeId !== null && Boolean((await db.select({ proposalId: schema.keptTimes.proposalId }).from(schema.keptTimes).where(eq(schema.keptTimes.id, booking.keptTimeId)))[0]?.proposalId),
    cardClock: role === "customer" && booking.stage === "card" ? await cardClockOf(booking, profile?.displayName ?? other?.name ?? said.thisHost, now, said.book) : null,
  };
}

/**
 * What Stripe's card form needs for a paid request that is still at its card step; null when it
 * could not be read just now (nothing was sent, and nothing is held).
 */
export async function cardFormSecret(booking: { id: string; stripeSetupIntentId: string | null }, customer: { id: string; name: string; email: string }, now: Date): Promise<string | null> {
  if (!booking.stripeSetupIntentId) {
    // The request was written down, but its card step could not be made at Stripe then. It is made now (once: the
    // same step however often the page is opened), so the page is not stuck saying "reload".
    return cardStepOf({ bookingId: booking.id, customer, now })
      .then((step) => step?.clientSecret ?? null)
      .catch((error) => {
        console.error(`[bookings] could not make the card step for booking ${booking.id}`, error);
        return null;
      });
  }
  return stripe()
    .setupIntents.retrieve(booking.stripeSetupIntentId)
    .then((setup) => setup.client_secret)
    .catch((error) => {
      console.error(`[bookings] could not load the card form for booking ${booking.id}`, error);
      return null;
    });
}
