/**
 * The home page's own sentences that both the website's page and the phone app show (plans/36,
 * plans/45-phone-apps/04-the-home-page.md), kept in one place so the two say the same.
 */
import { PASSED_OVER, TIME_TAKEN } from "@/lib/booking/rules";

const REQUEST_LABEL: Record<string, string> = {
  card: "card details needed to send it",
  waiting: "waiting for the host's answer",
  declined: "the host could not take it",
  // Never "the host accepted another request" (plans/135-a-clashing-request-stays.md).
  passed_over: TIME_TAKEN,
  ran_out: "ended without an answer",
  taken_back: "you took it back",
};
/** A booking a member made with their membership time that is not (or not yet) a call. */
const MEMBER_REQUEST_LABEL: Record<string, string> = {
  paying: "this month's payment is being taken; open it to finish the booking",
  ran_out: "not booked",
};

/** How one of a person's own requests stands, in words. */
export function requestWords(booking: { source: string; stage: string; endedReason: string | null }): string {
  return (booking.source === "member" ? MEMBER_REQUEST_LABEL[booking.stage] : booking.endedReason === PASSED_OVER.proposed ? booking.endedReason : booking.endedReason === TIME_TAKEN ? TIME_TAKEN : REQUEST_LABEL[booking.stage]) ?? booking.stage;
}

/** The words of the home page's boxes "Upcoming calls" and "Your requests" (plans/141-requests-on-the-home-page.md), for the website and the phone apps. */
export const HOME_LIST_WORDS = {
  upcoming: "Upcoming calls",
  open: "Open",
  hosting: "You host this call",
  more: "More calls are on your calendar.",
  requests: "Your requests",
  /** A request still at its card step: it was not sent (or, for a time the host kept, not booked). The card may even be saved at Stripe and only not confirmed here yet, so the words say no more than this. */
  cardNotSaved: "Not finished yet",
  finishCard: "Finish",
  /** A member's first booking of the month, while the month's payment goes through. */
  paying: "This month's payment is being taken",
  chooseAnother: "Choose another time",
  /**
   * Rows for what waits for the person's own choice (plans/142, rule C). Since plans/143 a proposal names the time
   * the host cannot do (`cannotDo` below); this one is left for a proposal with no request behind it, which cannot
   * exist. ("Choose a time", the old words of its link, went with part 2 of plans/143: "Proposed other times" is the link now.)
   */
  proposed: "Proposed another time",
  /** A time a host keeps for the person: followed by the time, and then `keptFor`. */
  keeping: "Keeping ",
  keptFor: " for you",
  bookIt: "Book it",
  /**
   * Rows that say what they are (plans/143-home-rows-say-what-they-are.md). A request that waits for the host's
   * answer: the word after its date and time (rule C2).
   */
  pending: "Pending",
  /**
   * Times a host proposed in place of a request (rule C3): `cannotDo`, the time that was asked for, a full stop; and
   * `proposedOther` is the link to those times, where "See the times" first stood (the founder, 17 December 2026).
   */
  cannotDo: "Cannot do ",
  cannotDoEnd: ".",
  proposedOther: "Proposed other times",
  /** On a booked call the other person proposed to move (rule A): after that person's name. The sentence itself is the link to the times (the founder, 17 December 2026). */
  asksToMove: " asks to move this call",
  /**
   * Under the first few times of "Requests for you", when a host has more (rule B): the way to all of them. The
   * website's page writes the same sentence itself (src/app/page.tsx); the phone apps are sent this one.
   */
  seeAllRequests: (count: number) => `See all ${count} requests`,
  /** The same link while every time asked for is shown: her list of requests also holds "Times you proposed", which is nowhere else in the apps. */
  requestsPage: "The requests page",
} as const;

/**
 * What the home page says when no call is coming. `nothingYet`: the person follows nobody and has asked nobody; they get
 * no line at all, only the search box, whose own hint says what to do (the founder, 2026-12-11).
 * `paused`: a paused person may not ask anyone, so the line does not invite them to (plans/61-walk-findings.md).
 */
export function noCallWords(nothingYet: boolean, paused = false): string | null {
  if (paused) return "You have no call coming up.";
  return nothingYet ? null : "You have no call coming up. Find a host to ask for one.";
}
