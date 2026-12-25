/**
 * How one of a person's own requests stands, in words, for the website's page and the phone app alike (plans/36,
 * plans/45-phone-apps/04-the-home-page.md): these need a request's record, and the reasons that are stored with
 * it. The home page's sentences themselves are in ./home-words.ts.
 */
import { PASSED_OVER, TIME_TAKEN } from "@/lib/booking/rules";
import type { OwnStanding } from "./calendar";
import type { HomeWords } from "./home-words";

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

/**
 * How one of a person's own requests stands, in English words that begin with a small letter. The calendar said
 * them after "My request: "; since plans/171, piece 2d, it says a whole sentence in the reader's language, chosen
 * by `requestStandingName` below, and these words only where that names nothing, and to a phone app built before.
 * A row of "My requests" says how a request ended through `requestEndedSaid` below.
 */
export function requestWords(booking: { source: string; stage: string; endedReason: string | null }): string {
  return (booking.source === "member" ? MEMBER_REQUEST_LABEL[booking.stage] : booking.endedReason === PASSED_OVER.proposed || booking.endedReason === PASSED_OVER.memberTime ? booking.endedReason : booking.endedReason === TIME_TAKEN ? TIME_TAKEN : REQUEST_LABEL[booking.stage]) ?? booking.stage;
}

/**
 * Which of the calendar's sentences says how a request stands (plans/171, piece 2d): the table from the English
 * words above to a sentence's name. Null for a standing the calendar has no sentence for: a request that has
 * ended (the calendar never shows one), and a member's booking (part 4).
 */
const STANDING_NAME: Record<string, OwnStanding> = {
  [REQUEST_LABEL.card]: "card",
  [REQUEST_LABEL.waiting]: "waiting",
};
export function requestStandingName(booking: { source: string; stage: string; endedReason: string | null }): OwnStanding | null {
  const english = requestWords(booking);
  return Object.hasOwn(STANDING_NAME, english) ? STANDING_NAME[english] : null;
}

/**
 * How a request that got a "no" ended, as its row of "My requests" says it, in the reader's language
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2c). The reason stays as it was stored, in
 * English, and so does the standing; this is the table from the two to a sentence. `words`: the area "home" as
 * said to the reader. A reading the table does not know is shown as it always was: the English one, with a
 * capital letter.
 */
const ENDED_SENTENCE: Record<string, keyof HomeWords["ended"]> = {
  [REQUEST_LABEL.declined]: "declined",
  [TIME_TAKEN]: "timeTaken",
  [REQUEST_LABEL.ran_out]: "ranOut",
  [PASSED_OVER.memberTime]: "memberTime",
};
export function requestEndedSaid(words: Pick<HomeWords, "ended">, booking: { source: string; stage: string; endedReason: string | null }): string {
  const english = requestWords(booking);
  const sentence = Object.hasOwn(ENDED_SENTENCE, english) ? ENDED_SENTENCE[english] : null;
  return sentence ? words.ended[sentence] : english.charAt(0).toUpperCase() + english.slice(1);
}

/**
 * What is left here of the words of "Upcoming calls" and "My requests" (plans/141-requests-on-the-home-page.md).
 * The sentences a person reads there are in ./home-words.ts since plans/171, piece 2c, said in the reader's
 * language. These three are not: each waits for its own part of that plan, or is never shown.
 */
export const HOME_LIST_WORDS = {
  /** A member's first booking of the month, while the month's payment goes through. plans/171, part 4: memberships, moved later. */
  paying: "This month's payment is being taken",
  /** No screen shows it any more (plans/142): an app built before that plan refuses the whole box without the words, and draws them only with a host to open, which is never sent. */
  chooseAnother: "Choose another time",
  /**
   * Under the first few times of "Requests for me", when a host has more (rule B): the way to all of them. The
   * website's page writes the same sentence itself (src/app/page.tsx); the phone apps are sent this one.
   * plans/171, part 3: a host's screen, moved later.
   */
  seeAllRequests: (count: number) => `See all ${count} requests`,
} as const;
