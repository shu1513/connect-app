/**
 * What the calendar a host paints her hours on says, on the website and in the phone apps
 * (plans/94-available-hours-calendar.md; plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3m): the
 * calendar itself, the box of one block, the box of one day, what a screen reader hears of a block, her hours as
 * plain lines, and the people who wait for a time in an hour of her week (plans/162-waiting-on-her-hours.md), with
 * the row about them on her home page.
 *
 * Sentences only, each whole, with a blank where a day, an hour or a number is put in. The functions that fill one
 * stand below the list. The names of days and hours are not here: the device writes them (./day-names.ts), and
 * "midnight" is one of the area "time" (./time-words.ts).
 *
 * Not here, because each already stands in another area and a sentence stands once: "Today" and the four arrows
 * ("The week before" …) and the box's "Close" (the area "home-calendar"), "Cancel", "Show the whole day" and "Show
 * fewer hours" (the area "notify"), "Remove" (the area "cards"), "Saving…" (the area "sign-in"), and the comma
 * between the earlier stretches of a list (the area "lists"). What the page "Available hours" says too is that
 * page's (the area "hours", ./hours-words.ts): "Add hours", "Change these hours", "Day", "From", "To", the line
 * about midnight, "Members only", and a day of her week with its hours on one line. What "Members
 * only" hours are booked with is the area "hours-terms", which only the server says: the website's calendar is
 * handed it, and the apps are sent it by the server.
 *
 * In this folder, importing nothing outside it, because the phone app reads it too.
 */
import { hourSaid, plainDaySaid, sentenceLanguage, weekdaySaid } from "./day-names";
import { ENGLISH, type Language } from "./languages";
import { type ListSentences, listSaid } from "./list-words";
import { partsOf, say } from "./say";
import { sentenceParts, type SentencePart } from "./sentence-parts";
import { clockSaid, TIME_WORDS, type TimeWords } from "./time-words";
import { ZONE_WORDS, zoneSaid } from "./zone-list";

export const HOURS_GRID_WORDS = {
  /** Over the calendar. `zone`: the clock her calendar runs on. */
  zone: "Times are in your calendar's time zone ({zone}).",
  how: "Press and drag on the calendar to add hours. Press a block to change or remove it. On a phone, tap an empty time.",
  /** The same for the phone app, where a finger taps and drags an edge. */
  howPhone: "Tap an empty time to add an hour.",
  unsaved: "You have changes that are not saved.",
  /** Under the calendar, only while something is not saved (the founder, 22 December 2026: no sentence, "Save changes" and "Cancel"; "Cancel" is the area "notify"'s). */
  save: "Save changes",
  newTitle: "New hours",
  repeat: "Repeat",
  everyWeek: "Every week",
  /** "Every Monday": the choice that changes her usual week. */
  every: "Every {weekday}",
  /** "Only Monday, December 21": the choice that gives one date its own hours. */
  only: "Only {day}",
  /**
   * "For 3 weeks": the choice between the two, for a block that is there (plans/190-time-off-on-the-calendar.md).
   * The date she pressed and the same weekday of the weeks after it. The mark is where the number field stands.
   */
  forWeeks: "For <n></n> weeks",
  /** What a screen reader calls that number field. */
  weeksNumber: "Number of weeks",
  alsoOn: "On these days",
  /** Above the calendar for a host who came by "Add hours just for members": what she adds now is for members, until she saves. */
  membersNow: "Hours you add now are for your members only, shown in blue.",
  /** Who can book a block: one of two, chosen with radio buttons (the founder, 14 December 2026). */
  whoTitle: "Who can book",
  everyone: "Everyone",
  done: "Done",
  backToUsual: "Back to my usual hours",
  /** On a block of a date's own hours, and beside its look in the calendar's key. */
  onlyMark: "Only this date",
  /** On a block that only members can book. */
  membersMark: "Members",
  /** On a block that is both. */
  onlyMembersMark: "Only this date · Members",
  ownNote: "This date has its own hours, so a change here is for this date only. To go back to your usual week on this date, press the date's name over the calendar.",
  farNote: "This date is more than a year ahead, so a change here is for every week.",
  keyUsual: "Open every week",
  bothTimes: "Enter both times, for example 09:00 and 12:00.",
  endAfterStart: "The end must be later than the start. To go past midnight, add the rest on the next day.",
  noDay: "Choose at least one day.",
  /** What a change is refused with before anything is sent: on a day of her usual week ("Monday"), and on one date ("Monday, December 21"). */
  overlapWeekday: "Those hours overlap hours you already have on {weekday}.",
  overlapDate: "Those hours overlap hours you already have on {day}.",
  tooManyWeekday: "That is a lot of separate hours for {weekday}. Remove some first.",
  tooManyDate: "That is a lot of separate hours for {day}. Remove some first.",
  thisWeek: "This week",
  followsUsual: "This date follows your usual week.",
  hasOwn: "This date has its own hours. They stand in place of your usual week on this date.",
  isClosed: "You are closed on this date, whatever your usual week says.",
  closeDate: "Close this date",
  ownShort: "Own hours",
  notSent: "That could not be sent. Check your connection, then press Save again.",
  needsScripts: "The calendar you set your hours on appears here in a moment. If it does not, scripts (JavaScript) are switched off in your browser, and the calendar needs them.",
  usualTitle: "My usual week",
  ownTitle: "Dates with their own hours",
  leave: "You have changes that are not saved. Leave this page without saving them?",
  /** The same question under a heading that already says what is not saved (the phone's own box). */
  leaveAsk: "Leave this page without saving them?",

  /**
   * A stretch of hours inside a line of words: "9:00 AM to 12:00 PM", "9:00 AM to midnight". (Two times of day.)
   */
  span: "{from} to {to}",
  /** The same as a block of the calendar shows it: "9:00 AM – 12:00 PM". */
  range: "{from} – {to}",
  /** A stretch only members can book, in the list of one day's hours. */
  spanMembers: "{from} to {to} (members only)",
  /** Her dates with their own hours as plain lines, before the calendar is drawn: a date she is closed on, and a date with its hours. */
  dateClosed: "{day}: closed",
  dateHours: "{day}: {hours}",
  /**
   * How several stretches of one date are said in a row: with commas only, as a list of times is written. Two of
   * the four sentences a list is made of (./list-words.ts): two stretches, and the last two of more. The comma
   * between the earlier ones is the one every list has (the area "lists"). The step "Fewer hours" joins the names
   * of people with the same two (src/lib/booking/cut-answer.ts).
   */
  hoursTwo: "{first}, {second}",
  hoursEnd: "{first}, {last}",

  /** What a screen reader says of a day's name over the calendar, for a date she is closed on and a date with its own hours. */
  dayClosedSaid: "{day}, closed on this date",
  dayOwnSaid: "{day}, only this date",
  /** What a screen reader says of one block: its date, its hours, whether it is of her usual week or of this date only, and who can book it. */
  blockUsualSaid: "{day}, {from} to {to}, every {weekday}",
  blockUsualMembersSaid: "{day}, {from} to {to}, every {weekday}, members only",
  blockOwnSaid: "{day}, {from} to {to}, only this date",
  blockOwnMembersSaid: "{day}, {from} to {to}, only this date, members only",
  /** A block for members that cannot be changed in the app, in its box. */
  lockedSaid: "{day}, {from} to {to} (members only)",

  /** The people who wait (plans/162). In the calendar's key, beside a sample number. */
  keyWaiting: "Waiting",
  /**
   * In the key, beside the grey of what she is taken for: a booked call, a time she keeps for one person, her break
   * after each. The calendar on which she chooses a time for one person says it beside the same grey.
   */
  busy: "Busy",
  /** What a screen reader says of such a grey stretch: on the website, where the day is said before it, and in the app. */
  busySaid: "Busy, {from} to {to}",
  busyDaySaid: "{day}, Busy, {from} to {to}",
  /**
   * What an hour's number says aloud: its date, the hour, how many people, and what can be done there or what stands
   * there already. "Tuesday, December 29, 2 PM to 3 PM. 3 people waiting. Add hours."
   */
  spot: "{day}, {from} to {to}. {people, plural, one {# person waiting} other {# people waiting}}.",
  spotAdd: "{day}, {from} to {to}. {people, plural, one {# person waiting} other {# people waiting}}. Add hours.",
  spotBusy: "{day}, {from} to {to}. {people, plural, one {# person waiting} other {# people waiting}}. Busy.",
  spotOpen: "{day}, {from} to {to}. {people, plural, one {# person waiting} other {# people waiting}}. Open.",
  /**
   * On her home page, the way to her hours, where the numbers stand (plans/162: the number is people). "<b>…</b>":
   * the count, which the row draws in bold. "… for a time with you" since 24 December 2026 (the founder's choice
   * among three; before: "… for an opening").
   */
  waitingRow: "<b>{people, plural, one {# person} other {# people}}</b> {people, plural, one {is} other {are}} waiting for a time with you",
} as const;
export type HoursGridWords = typeof HOURS_GRID_WORDS;

/**
 * What the calendar is said with: its own sentences as the reader gets them, "midnight" (the area "time"), the
 * reader's language, and what the browser or the phone calls its own language ("es-MX"; `hourSaid`, ./day-names.ts).
 */
export type GridSaid = { words: HoursGridWords; time: Pick<TimeWords, "midnight">; language: Language; own?: string | null };
/** English: what every function below says when it is handed nothing. */
export const GRID_ENGLISH: GridSaid = { words: HOURS_GRID_WORDS, time: TIME_WORDS, language: ENGLISH };

/** A stretch of hours inside one day, in minutes from midnight. */
type Span = { startMinute: number; endMinute: number };
type Name = keyof HoursGridWords;

/**
 * The language of a day or an hour put INTO one of the sentences: the reader's once the sentence is translated,
 * English while it still waits in English, so that nobody reads "Montag, 09:00 to 17:00" (`sentenceLanguage`).
 */
const inside = (said: GridSaid, name: Name): Language => sentenceLanguage(said.words[name], HOURS_GRID_WORDS[name], said.language);
/** A time of day in that language, "midnight" for the end of a day. (English "midnight" inside a sentence that waits in English.) */
const clockIn = (said: GridSaid, language: Language, minutes: number): string => clockSaid(language === ENGLISH ? TIME_WORDS : said.time, minutes, language, said.own);
const timesIn = (said: GridSaid, language: Language, block: Span) => ({ from: clockIn(said, language, block.startMinute), to: clockIn(said, language, block.endMinute) });
const weekdayIn = (language: Language, weekday: number): string => weekdaySaid(weekday, "long", language) || "?";
const dayIn = (said: GridSaid, language: Language, day: string): string => plainDaySaid(day, "weekdayLong", language, said.own);

/**
 * The line over the calendar that names its clock. English shows the zone's own key with its underscores as spaces,
 * as it always has ("America/Los Angeles"); a reader of another language gets the zone's plain name from the area
 * "zones" ("Pacific Time (Los Angeles)"; plans/171, part 3, piece 3a's rule). `zones`: that area for the reader.
 */
export function gridZoneWords(timeZone: string, zones: typeof ZONE_WORDS = ZONE_WORDS, said: GridSaid = GRID_ENGLISH): string {
  return say(said.words.zone, { zone: said.language === ENGLISH ? timeZone.replace(/_/g, " ") : zoneSaid(zones, timeZone) }, said.language);
}

/** "Every Monday": the choice that changes her usual week. */
export function everyWords(weekday: number, said: GridSaid = GRID_ENGLISH): string {
  return say(said.words.every, { weekday: weekdayIn(inside(said, "every"), weekday) }, said.language);
}

/** "Only Monday, December 21": the choice that gives one date its own hours. */
export function onlyWords(day: string, said: GridSaid = GRID_ENGLISH): string {
  return say(said.words.only, { day: dayIn(said, inside(said, "only"), day) }, said.language);
}

/**
 * "For 3 weeks" cut where its number stands (plans/190): the words before the number and the words after it. The
 * website and the apps put a number field between the two; a screen reader in the apps hears the sentence with the
 * number in it (`forWeeksSaid`).
 */
export function forWeeksParts(said: GridSaid = GRID_ENGLISH): { before: string; after: string } {
  const parts = partsOf(said.words.forWeeks);
  const at = parts.findIndex((part) => typeof part !== "string");
  const text = (some: typeof parts) => some.map((part) => (typeof part === "string" ? part : part.text)).join("");
  return at < 0 ? { before: text(parts), after: "" } : { before: text(parts.slice(0, at)), after: text(parts.slice(at + 1)) };
}
/** "For 3 weeks". */
export function forWeeksSaid(weeks: number, said: GridSaid = GRID_ENGLISH): string {
  const { before, after } = forWeeksParts(said);
  return `${before}${weeks}${after}`;
}

/** "9:00 AM to 12:00 PM". */
export function blockWords(block: Span, said: GridSaid = GRID_ENGLISH): string {
  return say(said.words.span, timesIn(said, inside(said, "span"), block), said.language);
}

/**
 * "9:00 AM – 12:00 PM": what a block of the calendar shows. A label drawn alone, with no word in it: its hours
 * follow the reader at once. (A translation of "{from} – {to}" may be the same letters as the English, so whether
 * it "still waits" cannot be told from it.)
 */
export function rangeWords(block: Span, said: GridSaid = GRID_ENGLISH): string {
  return say(said.words.range, timesIn(said, said.language, block), said.language);
}

/** One stretch in the list of a day's hours: "9:00 AM to 12:00 PM", and "… (members only)" for one only members can book. */
export function listedWords(block: Span & { membersOnly: boolean }, said: GridSaid = GRID_ENGLISH): string {
  return block.membersOnly ? say(said.words.spanMembers, timesIn(said, inside(said, "spanMembers"), block), said.language) : blockWords(block, said);
}

/**
 * A date with its own hours as one plain line: "Monday, December 21: closed", "Monday, December 21: 9:00 AM to
 * 12:00 PM, 2:00 PM to 5:00 PM". `list`: the area "lists" as the reader gets it, for the comma between the earlier
 * stretches of three or more.
 */
export function dateLineWords(day: string, hours: readonly Span[], list: Pick<ListSentences, "start" | "middle">, said: GridSaid = GRID_ENGLISH): string {
  if (hours.length === 0) return say(said.words.dateClosed, { day: dayIn(said, inside(said, "dateClosed"), day) }, said.language);
  const listed = listSaid({ two: said.words.hoursTwo, start: list.start, middle: list.middle, end: said.words.hoursEnd }, hours.map((block) => blockWords(block, said)), said.language);
  // "{day}: {hours}" has no word of its own either: the day is written in the language its stretches are written in.
  return say(said.words.dateHours, { day: dayIn(said, inside(said, "span"), day), hours: listed }, said.language);
}

/**
 * What a screen reader says of a day's name over the calendar: the date, and for a date with its own hours that it
 * is closed or has them. A date that follows her usual week is said by its name alone, which is no sentence: it is
 * written in the reader's language as it is.
 */
export function dayHeadSaid(day: string, own: "closed" | "own" | null, said: GridSaid = GRID_ENGLISH): string {
  if (own === null) return dayIn(said, said.language, day);
  const name = own === "closed" ? "dayClosedSaid" : "dayOwnSaid";
  return say(said.words[name], { day: dayIn(said, inside(said, name), day) }, said.language);
}

/** What a screen reader says of one block: "Monday, December 21, 9:00 AM to 10:00 AM, every monday", "…, only this date, members only". */
export function blockSaid(day: string, block: Span, kind: { own: boolean; members: boolean }, weekday: number, said: GridSaid = GRID_ENGLISH): string {
  if (kind.own) {
    const name = kind.members ? "blockOwnMembersSaid" : "blockOwnSaid";
    const language = inside(said, name);
    return say(said.words[name], { day: dayIn(said, language, day), ...timesIn(said, language, block) }, said.language);
  }
  const name = kind.members ? "blockUsualMembersSaid" : "blockUsualSaid";
  const language = inside(said, name);
  // English has always said this label in small letters after the hours ("every monday"); another language keeps its day's name as it writes it.
  const usual = weekdayIn(language, weekday);
  return say(said.words[name], { day: dayIn(said, language, day), ...timesIn(said, language, block), weekday: language === ENGLISH ? usual.toLowerCase() : usual }, said.language);
}

/** A block for members that the app cannot change, in its box: "Monday, December 21, 9:00 AM to 12:00 PM (members only)". */
export function lockedSaid(day: string, block: Span, said: GridSaid = GRID_ENGLISH): string {
  const language = inside(said, "lockedSaid");
  return say(said.words.lockedSaid, { day: dayIn(said, language, day), ...timesIn(said, language, block) }, said.language);
}

/** What a screen reader says of a grey stretch she is taken for: "Busy, 6:00 PM to 6:35 PM"; with its `day` where nothing else says it. */
export function busySaid(block: Span, said: GridSaid = GRID_ENGLISH, day?: string): string {
  if (day === undefined) return say(said.words.busySaid, timesIn(said, inside(said, "busySaid"), block), said.language);
  const language = inside(said, "busyDaySaid");
  return say(said.words.busyDaySaid, { day: dayIn(said, language, day), ...timesIn(said, language, block) }, said.language);
}

/** What a change to her hours is refused with when two stretches of a day overlap: on a day of her usual week, or on one date. */
export function overlapWords(on: { weekday: number } | { day: string }, said: GridSaid = GRID_ENGLISH): string {
  return "weekday" in on ? say(said.words.overlapWeekday, { weekday: weekdayIn(inside(said, "overlapWeekday"), on.weekday) }, said.language) : say(said.words.overlapDate, { day: dayIn(said, inside(said, "overlapDate"), on.day) }, said.language);
}

/** The same when a day would have more separate hours than it can. */
export function tooManyWords(on: { weekday: number } | { day: string }, said: GridSaid = GRID_ENGLISH): string {
  return "weekday" in on ? say(said.words.tooManyWeekday, { weekday: weekdayIn(inside(said, "tooManyWeekday"), on.weekday) }, said.language) : say(said.words.tooManyDate, { day: dayIn(said, inside(said, "tooManyDate"), on.day) }, said.language);
}

/**
 * What an hour's number of waiting people says aloud: one whole sentence for each thing that can stand there.
 * `stands`: "add" for a number she can press, what is in the hour already for one she cannot, null for neither.
 */
export function spotSaid(day: string, hour: number, people: number, stands: "add" | "taken" | "open" | null, said: GridSaid = GRID_ENGLISH): string {
  const name = stands === "add" ? "spotAdd" : stands === "taken" ? "spotBusy" : stands === "open" ? "spotOpen" : "spot";
  const language = inside(said, name);
  return say(said.words[name], { day: dayIn(said, language, day), from: hourSaid(hour, language, false, said.own), to: hourSaid((hour + 1) % 24, language, false, said.own), people }, said.language);
}

/**
 * The row on her home page, in the parts it is drawn in: the count in bold, wherever in the sentence a language
 * puts it. "4 people" and " are waiting for a time with you".
 */
export function waitingRowParts(words: { waitingRow: string }, people: number, language: string): SentencePart[] {
  return sentenceParts(words.waitingRow, { people }, {}, language);
}
