/**
 * A host's "Available now" in one reader's language (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece
 * 3q): what the website's slide and its box are handed, and how a refusal of the switch is said.
 *
 * A file of its own because it reads the translation files from the disk (src/words/areas.ts), which the words
 * file (src/lib/home/available-now-words.ts) never does: that one is plain, and the browser and the phone apps
 * read it too.
 *
 * For the server only.
 */
import { minuteOfDay } from "@/lib/home/calendar";
import { clockTimeSaid, sentenceLanguage } from "@/lib/home/day-names";
import type { AvailableNowSaid } from "@/lib/home/available-now-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { isRefusal, type Refusal } from "@/lib/home/refusal";
import { say } from "@/lib/home/say";
import { words } from "@/words/areas";
import { refusalSaid } from "@/words/said";
import { AVAILABLE_NOW_REFUSALS } from "./available-now-refusals";
import { BookingError } from "./refused";

/**
 * Everything the slide and the box of people asking say, for this reader. "Available now", "Close", "Decline" and
 * the comma between names are read from the areas that had them first: a sentence stands once. "Try the block
 * again" is a block's word (the area "block").
 */
export function availableNowSaid(language: Language): AvailableNowSaid {
  const terms = words(language, "available-now-terms");
  return {
    now: words(language, "available-now"),
    title: words(language, "host-card").availableNow,
    close: words(language, "home-calendar").close,
    decline: words(language, "more-time").decline,
    comma: words(language, "lists").middle,
    payAfter: [terms.payAfterHost, terms.payAfterHostFee],
    blockAgain: words(language, "block").now.again,
    language,
  };
}

/**
 * "You have a booked call at 2:00 PM. You can be available now after it.", as it is thrown. `zone`: her
 * calendar's time zone, whose clock says the hour. English is written as it always was; `minute` (the same hour as
 * the minute of her day) is for a reader of another language, whose clock is written their way where the refusal
 * is caught (`switchRefusalSaid`).
 */
export function bookedSoonRefusal(soon: Date, zone: string | undefined): BookingError {
  const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: zone }).format(soon);
  return new BookingError(AVAILABLE_NOW_REFUSALS.bookedSoon, { time, ...(zone ? { minute: minuteOfDay(soon, zone) } : {}) });
}

/**
 * What switching "Available now" on was refused with, in the reader's language. As `refusalSaid`, but the hour in
 * "You have a booked call at …" is written as the reader's language writes a clock ("14:00"), once that sentence
 * is translated; while it still waits in English its hour is English too. `theirs`: that sentence in the reader's
 * language (a test hands in a made-up one).
 */
export function switchRefusalSaid(error: Refusal, language: Language, theirs: string = words(language, "available-now-refusals").bookedSoon): string {
  const minute = error.values.minute;
  if (isRefusal(error, AVAILABLE_NOW_REFUSALS.bookedSoon) && typeof minute === "number") {
    const time = sentenceLanguage(theirs, AVAILABLE_NOW_REFUSALS.bookedSoon, language) === ENGLISH ? "" : clockTimeSaid(minute, language);
    if (time) return say(theirs, { time }, language);
  }
  return refusalSaid(error, language);
}
