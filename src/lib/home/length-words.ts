/**
 * A length of time in words, in a person's language: "45 minutes", "1 hour", "1 hour 30 minutes"
 * (plans/171-the-app-in-your-language/01-the-groundwork.md, piece 1b). English says the same as
 * `lengthWords` (src/lib/booking/rules.ts), which the pages that are not translated yet still use.
 *
 * In this folder, importing nothing outside it, because the phone app reads it too.
 */
import { say } from "./say";

export const LENGTH_WORDS = {
  hours: "{hours, plural, one {# hour} other {# hours}}",
  minutes: "{minutes, plural, one {# minute} other {# minutes}}",
  /** An hour or more with minutes left over: "1 hour 30 minutes". Both blanks are filled with the two above. */
  both: "{hours} {minutes}",
  /** A notice of whole days: "1 day", "2 days". */
  days: "{days, plural, one {# day} other {# days}}",
  /**
   * A price with a rough figure in the reader's own money behind it (plans/182, part 13): "A$80.00 for 30 minutes
   * (about US$52)". `price` is the price as the place writes it; `figure` is a whole amount with its money's mark.
   */
  about: "{price} (about {figure})",
} as const;

/** A price as a place writes it, with the rough figure behind it when there is one (plans/182, part 13). */
export function aboutSaid(words: typeof LENGTH_WORDS, price: string, figure: string | null | undefined, language: string): string {
  return figure ? say(words.about, { price, figure }, language) : price;
}

export function lengthSaid(words: typeof LENGTH_WORDS, minutes: number, language: string): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return say(words.minutes, { minutes: rest }, language);
  if (rest === 0) return say(words.hours, { hours }, language);
  return say(words.both, { hours: say(words.hours, { hours }, language), minutes: say(words.minutes, { minutes: rest }, language) }, language);
}

/**
 * A notice in words: "10 minutes", "1 hour", "4 hours", and in whole days where it is whole days: "1 day", "2 days".
 * English says the same as `noticeWords` (src/lib/booking/rules.ts), which the pages that are not translated yet still use.
 */
export function noticeSaid(words: typeof LENGTH_WORDS, minutes: number, language: string): string {
  if (minutes % 1440 !== 0) return lengthSaid(words, minutes, language);
  return say(words.days, { days: minutes / 1440 }, language);
}
