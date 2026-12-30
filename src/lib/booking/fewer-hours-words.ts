/**
 * "Fewer hours: what happens to my members": the step that interrupts a host who saves fewer hours than her
 * members need, or a change that would take an invitation back (the rulebook's "When a host later offers fewer
 * hours"), in a person's language (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3n; rule 5: it
 * names members, and moves with the save it interrupts).
 *
 * Three objects, three areas:
 *
 * - `FEWER_HOURS_WORDS` ("fewer-hours"): the step's frame, what the change is, the choices' names.
 * - `FEWER_HOURS_TERMS` ("fewer-hours-terms"): what a choice DOES to a member, to an invitation or an offer, and
 *   to what she still owes. She goes ahead on these sentences by pressing "Save the new hours and these
 *   choices", so they are an area of their own that a round of translating can leave out until a lawyer has read
 *   it (plans/171, part 3, rule 3). Nothing records which wording she saw: her choices and the mark of what they
 *   were worked out from are what is saved.
 * - `FEWER_HOURS_REFUSALS` ("fewer-hours-refusals"): what a look at the step is refused with.
 *
 * Only the server says them: the website's page and the phone apps are sent the step as finished words
 * (`cutAnswer`, ./cut-answer.ts), and the apps only while memberships are fully on for them
 * (src/lib/app-door/calendar.ts). Sentences only; the functions that fill them stand under the objects, and take
 * the words they fill, so that this file reads no translation and a page in the browser can import it.
 */
import { HOURS_GRID_WORDS } from "@/lib/home/hours-grid-words";
import { clockSaid, TIME_WORDS, typedClockSaid, type TimeWords } from "@/lib/home/time-words";
import { plainDaySaid, sentenceLanguage, weekdaySaid } from "@/lib/home/day-names";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { LENGTH_WORDS, lengthSaid } from "@/lib/home/length-words";
import { LIST_WORDS, listSaid, type ListSentences } from "@/lib/home/list-words";
import { partsOf, say } from "@/lib/home/say";

export const FEWER_HOURS_WORDS = {
  title: "Fewer hours: what happens to my members",
  heading: "Choose for each member",
  allFit: "Everyone still fits. You can keep them all.",
  notAllFit: 'Your newest members start on "Pause". Change it as you like. The members you keep must fit in your new hours.',
  /** Said in place of the choices when every member still fits (the step is there only for an invitation or an offer that is taken back). */
  nothingForMembers: "All your members still fit. Nothing changes for them.",
  noMembers: "No member would get a next month, so there is nothing to choose.",

  // --- What changes in her hours. `day` is a day of the week, `from` and `to` are times of day.
  /** One stretch of her usual week, removed. */
  changeRemoved: "The change: {day}, {from} to {to} is removed.",
  /** One stretch changed into another; the second is the same for hours that are for her members only. */
  changeBecomes: "The change: {day}, {from} to {to} becomes {newDay}, {newFrom} to {newTo}.",
  changeBecomesMembers: "The change: {day}, {from} to {to} becomes {newDay}, {newFrom} to {newTo} (members only).",
  /** A whole set saved in one step (plans/94): `changes` is the list of every stretch that goes and every one that comes. */
  setChange: "The change to your usual week: {changes}.",
  setRemoved: "{day}, {from} to {to} is removed",
  setAdded: "{day}, {from} to {to} is added",
  /** How that list is joined: the four sentences a list is made of (src/lib/home/list-words.ts). */
  setList: { two: "{first}; {second}", start: "{first}; {rest}", middle: "{first}; {rest}", end: "{first}; {last}" },

  /** How much her members need, and how much her new hours give: both are lengths of time in words. */
  needed: "Your members need {needed} a month. Your new hours give {given}.",
  leaving: "{count, plural, one {# member is already leaving and needs no choice.} other {# members are already leaving and need no choice.}}",

  // --- One member, and what can be chosen
  /** A member's line: the name and the time of the membership. */
  member: "{name}: {time} a month",
  keep: "Keep",
  pauseNow: "Pause now",
  pauseLater: "Pause after this month",
  /** What a screen reader calls the list of smaller times. */
  smaller: "The smaller time to offer",
  save: "Save the new hours and these choices",
  savePlain: "Save the new hours",
  cancel: "Do not change anything",

  // --- The step for dates she took off (plans/191-members-when-dates-are-taken-off.md, rule 2). The first sentence
  // and the "Add …" sentence are the founder's own words.
  datesChange: "If you cut these hours, you would not have enough hours to keep all your members.",
  /**
   * How much to add, between which two dates, to keep whom: in whole hours, in minutes under an hour, and with a
   * length of time in words for the rest ("1 hour 30 minutes"). `from` and `to` are dates ("January 10").
   */
  datesAddHours: "{count, plural, one {Add # more hour between {from} and {to} to keep {name}'s membership.} other {Add # more hours between {from} and {to} to keep {name}'s membership.}}",
  datesAddMinutes: "Add {count} more minutes between {from} and {to} to keep {name}'s membership.",
  datesAddTime: "Add {time} more between {from} and {to} to keep {name}'s membership.",
  // Above her members, after the "Add …" lines and "Back to calendar": the other way out (the founder, 29 December
  // 2026). Without an "Add …" line the heading is "My members", said where it already stands (the area
  // "host-membership"); the name of each member's field, "Message", is the area "home-host"'s. A sentence stands once.
  datesOr: "Or choose members to pause",
  /** The choice that pauses a member when their month ends: `day` is that day ("January 10"). */
  datesPause: "Pause on {day}",
  datesBack: "Back to calendar",

  // --- Names
  // (How the names of the people an invitation or an offer is for are joined, with commas only and no "and", is
  // said from where such a list was first written: the calendar of her hours, the area "hours-grid", with the comma
  // every list has, the area "lists". `CutSaid.names` below.)
  /** In place of a name that cannot be read: of someone invited, of a member inside a list, of a member at the start of a line. */
  someone: "someone",
  aMember: "a member",
  aMemberFirst: "A member",
} as const;
export type FewerHoursWords = typeof FEWER_HOURS_WORDS;

export const FEWER_HOURS_TERMS = {
  /**
   * The choice "less time", with the list of smaller times where the mark stands: "Offer less time: [1 hour] a
   * month, at their price". A translator moves the mark to where the time belongs.
   */
  lessTime: "Offer less time: <time></time> a month, at their price",
  openPayment: "Their next payment is still open. Pausing cancels it and pauses them at once.",
  /** A member who has an open offer of more or less time: what each choice does to it. */
  openOffer: 'Has an open offer of {time} a month. "Keep" leaves it open. "Pause" cancels it.',
  /** What she still owes of months that are paid for: a length of time in words. */
  owed: "Months already paid for do not change: this month you still owe {owed}.",
  /** Invitations that no longer fit; the second names the people. "Would be": nothing is taken back until she saves. */
  invitations: "{count, plural, one {# open invitation no longer fits and would be taken back. They would be told.} other {# open invitations no longer fit and would be taken back. They would be told.}}",
  invitationsNamed: "{count, plural, one {# open invitation no longer fits and would be taken back: {names}. They would be told.} other {# open invitations no longer fit and would be taken back: {names}. They would be told.}}",
  /** Offers of more time that no longer fit (plans/133). Nothing else about those members changes. "Would be": nothing is cancelled until she saves (the founder, 15 December 2026). */
  moreOffers: "{count, plural, one {# offer of more time no longer fits and would be cancelled.} other {# offers of more time no longer fit and would be cancelled.}}",
  moreOffersNamed: "{count, plural, one {# offer of more time no longer fits and would be cancelled: {names}.} other {# offers of more time no longer fit and would be cancelled: {names}.}}",
  /** Under the choices: what each of them does. */
  after: [
    "Pause: they are told by email and keep the month they paid for. They can resume when there is room.",
    'Offer less time: they get an email to accept or say "No thanks". With "No thanks" or no answer, they are paused when their month ends. You cannot undo a "No thanks".',
    "You can undo a pause or cancel an unanswered offer in your member list, while their month runs and there is room.",
  ],
} as const;
export type FewerHoursTerms = typeof FEWER_HOURS_TERMS;

export const FEWER_HOURS_REFUSALS = {
  /** A look at the step for a change that does not make her week shorter. */
  notShorter: 'This change does not make your week shorter, so there is nothing to choose for your members. Nothing was changed. You can make it on "Available hours".',
} as const;

/**
 * Everything the step's sentences are filled from, for one reader: the two areas, the word for the end of a day
 * (the area "time"), a length of time in words (the area "lengths"), how people's names are joined with commas
 * only (`namesList`), and the reader's language.
 */
export type CutSaid = { words: FewerHoursWords; terms: FewerHoursTerms; time: Pick<TimeWords, "midnight">; lengths: typeof LENGTH_WORDS; names: ListSentences; language: Language };

/**
 * The four sentences a list of names with no "and" is made of: two names and the last two of more are the comma
 * between the stretches of a date's hours (the area "hours-grid"), the first and the middle of a longer list are
 * the comma every list has (the area "lists"). Each stands once, there.
 */
export const namesList = (grid: Pick<typeof HOURS_GRID_WORDS, "hoursTwo" | "hoursEnd">, lists: Pick<ListSentences, "start" | "middle">): ListSentences => ({ two: grid.hoursTwo, start: lists.start, middle: lists.middle, end: grid.hoursEnd });

/** The same in English, as the code writes it: for the checks and the readers that are English still. */
export const CUT_ENGLISH: CutSaid = { words: FEWER_HOURS_WORDS, terms: FEWER_HOURS_TERMS, time: TIME_WORDS, lengths: LENGTH_WORDS, names: namesList(HOURS_GRID_WORDS, LIST_WORDS), language: ENGLISH };

type Stretch = { weekday: number; startMinute: number; endMinute: number };

/**
 * The language a day, an hour or a length INSIDE one of these sentences is written in: the reader's once the
 * sentence is translated, English while it still waits (`sentenceLanguage`), with the words that go with it.
 */
function inside(said: CutSaid, sentence: string, english: string): { language: Language; time: Pick<TimeWords, "midnight">; lengths: typeof LENGTH_WORDS } {
  const language = sentenceLanguage(sentence, english, said.language);
  return language === ENGLISH ? { language, time: TIME_WORDS, lengths: LENGTH_WORDS } : { language, time: said.time, lengths: said.lengths };
}

/** A stretch of her week as three blanks: "Monday", "6:30 PM", "midnight". */
function stretchIn(said: CutSaid, sentence: string, english: string, hours: Stretch): { day: string; from: string; to: string } {
  const { language, time } = inside(said, sentence, english);
  return { day: weekdaySaid(hours.weekday, "long", language), from: clockSaid(time, hours.startMinute, language), to: clockSaid(time, hours.endMinute, language) };
}

/** A length of time for a blank of `sentence`: "2 hours", "1 hour 30 minutes", "30 minutes". */
function timeIn(said: CutSaid, sentence: string, english: string, minutes: number): string {
  const { language, lengths } = inside(said, sentence, english);
  return lengthSaid(lengths, minutes, language);
}

/** A length of time that stands alone (one line of the list of smaller times), in the reader's language. */
export function cutTimeSaid(said: CutSaid, minutes: number): string {
  return lengthSaid(said.lengths, minutes, said.language);
}

/**
 * The line that says what changes: one stretch of her usual week removed, or changed into another (`add`, with
 * its times as a form sends them, "18:30"; as the end of a stretch "00:00" is midnight).
 */
export function cutChangeSaid(said: CutSaid, removed: Stretch, add: { weekday: number; from: string; to: string; membersOnly?: boolean } | undefined): string {
  const { words } = said;
  if (!add) return say(words.changeRemoved, stretchIn(said, words.changeRemoved, FEWER_HOURS_WORDS.changeRemoved, removed), said.language);
  const [sentence, english] = add.membersOnly ? [words.changeBecomesMembers, FEWER_HOURS_WORDS.changeBecomesMembers] : [words.changeBecomes, FEWER_HOURS_WORDS.changeBecomes];
  const { language, time } = inside(said, sentence, english);
  return say(
    sentence,
    { ...stretchIn(said, sentence, english, removed), newDay: weekdaySaid(add.weekday, "long", language) || "?", newFrom: typedClockSaid(time, add.from, language), newTo: typedClockSaid(time, add.to, language, true) },
    said.language,
  );
}

/** The same line for a whole set saved in one step (plans/94): each stretch of her usual week that goes, and each that comes. A stretch she changed is one of each. */
export function cutSetChangeSaid(said: CutSaid, removed: readonly Stretch[], added: readonly Stretch[]): string {
  const { words } = said;
  const changes = [
    ...removed.map((hours) => say(words.setRemoved, stretchIn(said, words.setRemoved, FEWER_HOURS_WORDS.setRemoved, hours), said.language)),
    ...added.map((hours) => say(words.setAdded, stretchIn(said, words.setAdded, FEWER_HOURS_WORDS.setAdded, hours), said.language)),
  ];
  return say(words.setChange, { changes: listSaid(words.setList, changes, said.language) }, said.language);
}

export function cutNeededSaid(said: CutSaid, needed: number, hoursAfter: number): string {
  const { needed: sentence } = said.words;
  return say(sentence, { needed: timeIn(said, sentence, FEWER_HOURS_WORDS.needed, needed), given: timeIn(said, sentence, FEWER_HOURS_WORDS.needed, hoursAfter) }, said.language);
}

export function cutOwedSaid(said: CutSaid, owed: number): string {
  return say(said.terms.owed, { owed: timeIn(said, said.terms.owed, FEWER_HOURS_TERMS.owed, owed) }, said.language);
}

/**
 * One of the smaller times in the list INSIDE "Offer less time: [1 hour] a month, at their price": it follows that
 * sentence, so it stays English while the sentence still waits for its translation.
 */
export function cutLessTimeSaid(said: CutSaid, minutes: number): string {
  return timeIn(said, said.terms.lessTime, FEWER_HOURS_TERMS.lessTime, minutes);
}

/**
 * "Add 2 more hours between January 10 and February 9 to keep Sam's membership." (plans/191, rule 2): `first` and
 * `last` are the dates of the month that would not start, `minutes` what is missing in it.
 */
export function cutDatesAddSaid(said: CutSaid, name: string, minutes: number, first: string, last: string): string {
  // The dates, the number and the length stand INSIDE the sentence: in its language, English while it waits for its translation.
  const values = (sentence: string, english: string) => {
    const language = sentenceLanguage(sentence, english, said.language);
    return { language, name, from: plainDaySaid(first, "long", language), to: plainDaySaid(last, "long", language) };
  };
  if (minutes % 60 === 0) {
    const { language, ...rest } = values(said.words.datesAddHours, FEWER_HOURS_WORDS.datesAddHours);
    return say(said.words.datesAddHours, { ...rest, count: minutes / 60 }, language);
  }
  if (minutes < 60) {
    const { language, ...rest } = values(said.words.datesAddMinutes, FEWER_HOURS_WORDS.datesAddMinutes);
    return say(said.words.datesAddMinutes, { ...rest, count: minutes }, language);
  }
  const { language, ...rest } = values(said.words.datesAddTime, FEWER_HOURS_WORDS.datesAddTime);
  return say(said.words.datesAddTime, { ...rest, time: timeIn(said, said.words.datesAddTime, FEWER_HOURS_WORDS.datesAddTime, minutes) }, language);
}

/** "Pause on January 10": the choice that pauses a member on the day their month ends. The day follows the sentence's language. */
export function cutDatesPauseSaid(said: CutSaid, day: string): string {
  const language = sentenceLanguage(said.words.datesPause, FEWER_HOURS_WORDS.datesPause, said.language);
  return say(said.words.datesPause, { day: plainDaySaid(day, "long", language) }, language);
}

/** The names of the people a line is about, joined: "Ben, Ann". They stand INSIDE `sentence`, so they are joined its way: English while it waits. */
const namesSaid = (said: CutSaid, sentence: string, english: string, names: readonly string[]) => {
  const language = sentenceLanguage(sentence, english, said.language);
  return listSaid(language === ENGLISH ? CUT_ENGLISH.names : said.names, names, language);
};

export function cutInvitationsSaid(said: CutSaid, count: number, names: readonly string[]): string {
  return names.length > 0 ? say(said.terms.invitationsNamed, { count, names: namesSaid(said, said.terms.invitationsNamed, FEWER_HOURS_TERMS.invitationsNamed, names) }, said.language) : say(said.terms.invitations, { count }, said.language);
}

export function cutMoreOffersSaid(said: CutSaid, count: number, names: readonly string[]): string {
  return names.length > 0 ? say(said.terms.moreOffersNamed, { count, names: namesSaid(said, said.terms.moreOffersNamed, FEWER_HOURS_TERMS.moreOffersNamed, names) }, said.language) : say(said.terms.moreOffers, { count }, said.language);
}

export function cutLeavingSaid(said: CutSaid, count: number): string {
  return say(said.words.leaving, { count }, said.language);
}

export function cutMemberSaid(said: CutSaid, name: string, minutes: number): string {
  return say(said.words.member, { name, time: timeIn(said, said.words.member, FEWER_HOURS_WORDS.member, minutes) }, said.language);
}

export function cutOpenOfferSaid(said: CutSaid, minutes: number): string {
  return say(said.terms.openOffer, { time: timeIn(said, said.terms.openOffer, FEWER_HOURS_TERMS.openOffer, minutes) }, said.language);
}

/**
 * The choice "less time" as the two halves a screen draws around its list of smaller times: what stands before
 * the mark, and what stands after it. English: "Offer less time:" and "a month, at their price". A translation
 * that puts the time first or last leaves one half empty.
 */
export function lessHalves(sentence: string): { label: string; tail: string } {
  const parts = partsOf(sentence);
  const at = parts.findIndex((part) => typeof part !== "string" && part.mark === "time");
  const text = (some: typeof parts) => some.map((part) => (typeof part === "string" ? part : part.text)).join("").trim();
  return at === -1 ? { label: text(parts), tail: "" } : { label: text(parts.slice(0, at)), tail: text(parts.slice(at + 1)) };
}
