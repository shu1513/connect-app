/**
 * Booking's refusal, and the ones whose sentence has a blank to fill
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2h; rule 3).
 *
 * `BookingError` is a refusal that knows its sentence (src/lib/home/refusal.ts): its message is that sentence in
 * English, for logs, for the reason written on a request that ended, and for every check that reads English. The
 * sentences are in ./refusal-words.ts. What each maker here puts into a blank is a number or a name, never a word
 * of English: the notice of a time that is too close is counted (10 minutes, 4 hours, 2 days), so that each
 * language counts it its own way.
 *
 * Plain: nothing of the database is read here, so a unit test can ask it.
 */
import { stoppedSentence } from "@/lib/disputes/stopped-words";
import { APP_NAME } from "@/lib/home/app-name";
import { Refusal } from "@/lib/home/refusal";
import { NOW, PAY_AFTER } from "./now-rules";
import { BOOKING_REFUSALS } from "./refusal-words";
import { AFTER_CALL_MINUTES, KEPT_LEAD_MINUTES, LIMITS } from "./rules";

/** A problem the person can understand. Its message is safe to show them. */
export class BookingError<T extends string = string> extends Refusal<T> {}

const NO = BOOKING_REFUSALS;

export const refused = {
  requestsOff: () => new BookingError(NO.requestsOff, { app: APP_NAME }),
  /**
   * A time that is only too close: "… takes requests until 10 minutes before a time." Counted the way
   * `noticeSaid` (src/lib/home/length-words.ts) says a notice: in whole days where it is whole days, else in hours
   * and minutes.
   */
  tooSoon: (host: string, noticeMinutes: number) => {
    if (noticeMinutes % 1440 === 0) return new BookingError(NO.tooSoonDays, { host, days: noticeMinutes / 1440 });
    const hours = Math.floor(noticeMinutes / 60);
    const minutes = noticeMinutes % 60;
    if (hours === 0) return new BookingError(NO.tooSoonMinutes, { host, minutes });
    if (minutes === 0) return new BookingError(NO.tooSoonHours, { host, hours });
    return new BookingError(NO.tooSoonHoursMinutes, { host, hours, minutes });
  },
  tooSoonKept: () => new BookingError(NO.tooSoonKept, { minutes: KEPT_LEAD_MINUTES }),
  takenThen: () => new BookingError(NO.takenThen, { minutes: AFTER_CALL_MINUTES }),
  takenNow: () => new BookingError(NO.takenNow, { minutes: AFTER_CALL_MINUTES }),
  takenSoon: () => new BookingError(NO.takenSoon, { minutes: PAY_AFTER.offBeforeMinutes }),
  waitingPerHost: () => new BookingError(NO.waitingPerHost, { limit: LIMITS.waitingPerHost }),
  waitingTotal: () => new BookingError(NO.waitingTotal, { limit: LIMITS.waitingTotal }),
  upcomingFree: () => new BookingError(NO.upcomingFree, { limit: LIMITS.upcomingFree }),
  noteTooLong: () => new BookingError(NO.noteTooLong, { max: LIMITS.noteMax }),
  nowAfterNo: () => new BookingError(NO.nowAfterNo, { minutes: NOW.cooldownMinutes }),
  nowNotAnswered: () => new BookingError(NO.nowNotAnswered, { minutes: NOW.cooldownMinutes }),
  /**
   * What `whyNoNewPayment` (src/lib/disputes/paying.ts) answered, as the refusal that knows which of its three
   * sentences that is. A text it does not know is thrown as it came, and is then read in English.
   */
  stopped: (text: string) => {
    const known = stoppedSentence(text);
    return known ? new BookingError(known.sentence, known.values) : new BookingError(text);
  },
};
