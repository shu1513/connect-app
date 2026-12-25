/**
 * A moment written out for the person who RECEIVES an email, a message from the app or a calendar entry: in THEIR
 * time zone, and in the language of the SENTENCE it is put into
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, rule 6, piece 5a).
 *
 * The twin of `whenFor` (src/lib/booking/emails.ts), which writes fixed American English. In English this writes
 * the same to the letter; in another language the same parts, as that language writes them. It stands in a file of
 * its own, so that no piece has to change the booking emails' file for it. Built on `whenSaid`
 * (src/lib/disputes/when-said.ts, piece 4h) and the date helpers of src/lib/home.
 *
 * The forms the app writes to a person today, read from the code (each is one choice of `MomentForm`):
 *
 *   "Tuesday, December 1 at 2:15 AM EST"   every `whenFor(person, moment)`: the weekday, the day, the time and the
 *                                          zone's short name, no year. About 60 places in the emails. The form
 *                                          when none is named.
 *   "Tue, Dec 1, 2:15 AM EST"              `{ day: "short" }`: a line of "Maya has a time open"
 *                                          (`waitMessage`, src/lib/waits/rules.ts).
 *   "2:15 AM EST"                          `{ day: "none" }`: a time alone, in the subject "You have a call with
 *                                          Maya today at …" (`hourReminderSubject`, notifications/reminder-rules.ts).
 *   "2026-12-01"                           no moment but a plain day, as it was typed: the day a written request
 *                                          reached us, in the note of "Cancel within 14 days". That is `dayWritten`.
 *
 * And what no email writes today but a sentence may need, by the same choices: without the weekday
 * (`{ weekday: false }`, "December 1 at 2:15 AM EST"), with the year (`{ year: true }`, "Tuesday, December 1, 2026
 * at 2:15 AM EST"), without the zone's name (`{ zone: false }`), and a day alone (`{ time: false }`, "Tuesday,
 * December 1").
 *
 * WHICH LANGUAGE: the sentence's, not simply the receiver's. A sentence that still waits for its translation is
 * English, and so is the moment inside it, so nobody reads "Your call on Dienstag, 1. Dezember um 02:15".
 * `momentInSentence` works that out from the sentence itself; `momentWritten` takes the language as worked out.
 *
 * Plain functions that read nothing from the database. (The file `whenFor` lives in opens it, so a test of this
 * file stands in for "@/db", as the tests of `whenSaid` do.)
 */
import { whenFor, zoneFor } from "@/lib/booking/emails";
import { whenSaid } from "@/lib/disputes/when-said";
import { plainDaySaid, sentenceLanguage } from "@/lib/home/day-names";
import { ENGLISH, type Language } from "@/lib/home/languages";

/** Whose moment it is: only the time zone saved on their account is read (none saved: New York, as `zoneFor` says). */
type Receiver = { timeZone: string | null };

/**
 * Which parts of a moment are written. Nothing named: everything but the year, as `whenFor` writes it.
 *
 *   `day`      "long" (the default) "Tuesday, December 1"; "short" "Tue, Dec 1"; "none": a time alone.
 *   `weekday`  the weekday before the day. Left out: yes.
 *   `year`     the year after the day. Left out: no.
 *   `time`     the time of day. Left out: yes. `false`: a day alone.
 *   `zone`     the zone's short name after the time ("EST"). Left out: yes. A day alone has none.
 */
export type MomentForm =
  | { day?: "long" | "short"; weekday?: boolean; year?: boolean; time?: boolean; zone?: boolean }
  // A time alone always has its time.
  | { day: "none"; zone?: boolean };

/** What the date writer is asked for, for one form. */
function partsOf(form: MomentForm): Intl.DateTimeFormatOptions {
  const time = form.day === "none" || form.time !== false;
  const clock: Intl.DateTimeFormatOptions = time ? { hour: "numeric", minute: "2-digit", ...(form.zone === false ? {} : { timeZoneName: "short" }) } : {};
  if (form.day === "none") return clock;
  const length = form.day ?? "long";
  return { ...(form.weekday === false ? {} : { weekday: length }), month: length, day: "numeric", ...(form.year ? { year: "numeric" } : {}), ...clock };
}

/** Whether a form is the one `whenFor` writes: nothing chosen that differs from it. */
const isWhole = (form: MomentForm): boolean => form.day !== "none" && (form.day ?? "long") === "long" && form.weekday !== false && !form.year && form.time !== false && form.zone !== false;

/**
 * A moment for this receiver, in their time zone, written in `written`: the language of the sentence it goes into
 * (`sentenceLanguage`, src/lib/home/day-names.ts; or use `momentInSentence`, which asks it for you).
 *
 * English is the American way to the letter, as `whenFor` and its like have always written it. Another language
 * writes the same parts its own way; one the date writer does not know gets the American way.
 */
export function momentWritten(receiver: Receiver, written: Language, moment: Date, form: MomentForm = {}): string {
  if (isWhole(form)) return written === ENGLISH ? whenFor(receiver, moment) : whenSaid(receiver, moment, written);
  const options = { timeZone: zoneFor(receiver), ...partsOf(form) };
  const american = () => new Intl.DateTimeFormat("en-US", options).format(moment);
  if (written === ENGLISH) return american();
  try {
    return new Intl.DateTimeFormat(written, options).format(moment);
  } catch {
    return american();
  }
}

/**
 * The same, for a moment that fills a blank of ONE sentence: written in the receiver's language once that sentence
 * is translated, in English while it still waits.
 *
 *   `said`      the sentence as the receiver's words have it: `words(language, "booking-email").accepted`
 *   `english`   the same entry of the English object: `BOOKING_EMAIL.accepted`
 *   `language`  the receiver's language (src/lib/receiver-language.ts)
 */
export function momentInSentence(receiver: Receiver, moment: Date, said: string, english: string, language: Language, form: MomentForm = {}): string {
  return momentWritten(receiver, sentenceLanguage(said, english, language), moment, form);
}

/**
 * A plain day ("2026-12-01": a day with no clock time and no time zone, as someone typed it) inside a sentence.
 * English leaves it exactly as it is kept, which is how the emails have always written it; another language writes
 * it out its own way, with the year ("1. Dez. 2026"). What is no day is handed back as it came.
 */
export function dayWritten(day: string, written: Language): string {
  if (written === ENGLISH) return day;
  return plainDaySaid(day, "shortYear", written) || day;
}
