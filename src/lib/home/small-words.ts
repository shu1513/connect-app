/**
 * Small things that many screens say, in a person's language: how long until a room opens and how long ago a
 * call began, a person's average, a card's name, and two stand-ins
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2a). The functions that pick and fill the
 * countdown's sentences are in ./rules.ts, where they always were; the ones here are read by files outside
 * this folder too.
 *
 * In this folder, importing nothing outside it, because the phone app reads it too.
 */
import { ENGLISH } from "./languages";
import { say } from "./say";
import { markedEnglish } from "./translated";

export const SMALL_WORDS = {
  /** After "You can enter": "in 3 days". Under an hour the screen shows a running clock, "12:34", which is digits in every language. */
  inDays: "in {days, plural, one {# day} other {# days}}",
  /** For the one day before two whole days are left: "in 1 day 4 hours". */
  inDaysHours: "in {days, plural, one {# day} other {# days}} {hours, plural, one {# hour} other {# hours}}",
  inHours: "in {hours, plural, one {# hour} other {# hours}}",
  inHoursMinutes: "in {hours, plural, one {# hour} other {# hours}} {minutes, plural, one {# minute} other {# minutes}}",
  /** After "The booked start was": in the first minute. */
  justNow: "just now",
  minutesAgo: "{minutes, plural, one {# minute} other {# minutes}} ago",
  hoursAgo: "{hours, plural, one {# hour} other {# hours}} ago",
  hoursMinutesAgo: "{hours, plural, one {# hour} other {# hours}} {minutes, plural, one {# minute} other {# minutes}} ago",
  /** In place of the minutes of a call now that is still running and has no length. */
  noLength: "No fixed length",
  /** In place of a person's name, when it cannot be found. */
  unknown: "Unknown",
  /** A person's average, after a star: "4.8 from 21 ratings". Fewer than five ratings are never shown as an average. */
  average: "{average} from {count, plural, one {# rating} other {# ratings}}",
  /** In place of an average, for someone who has too few ratings. */
  averageNew: "New",
  /** All that is ever shown of a card: "Visa ending 4242". The brand's name stays as it is in every language. */
  card: "{brand} ending {last4}",
  /** A card whose brand has no name here. */
  cardNoBrand: "Card ending {last4}",
} as const;

/** An average as a language writes a number with one place after the point: "4.8", and "4,8" in German. English is written as it always was. */
function averageNumber(average: number, language: string): string {
  if (language === ENGLISH) return average.toFixed(1);
  try {
    return new Intl.NumberFormat(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(average);
  } catch {
    return average.toFixed(1);
  }
}

/** "4.8 from 21 ratings", or "New". Never one particular rating. */
export function averageSaid(words: typeof SMALL_WORDS, shown: { average: number; count: number } | null, language: string): string {
  if (!shown) return words.averageNew;
  // While the sentence waits for its translation it is English, and so is its number: "4.8 from 21 ratings", never "4,8 from 21 ratings".
  const waits = words.average.includes(markedEnglish(SMALL_WORDS.average));
  return say(words.average, { average: averageNumber(shown.average, waits ? ENGLISH : language), count: shown.count }, language);
}

/** "Visa ending 4242"; `brand` is the brand's name as a person knows it, or nothing for a brand that has none here. */
export function cardSaid(words: typeof SMALL_WORDS, brand: string | undefined, last4: string, language: string): string {
  return brand ? say(words.card, { brand, last4 }, language) : say(words.cardNoBrand, { last4 }, language);
}
