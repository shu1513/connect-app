/**
 * What only a HOST reads on "My calendar" of the home page, on the website and in the phone apps
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3s): the block of a time people asked her for and
 * its box, the block of a time she keeps for one person and its box, her notes for a day, the mark of a reminder
 * of hers, what a finished call earned, the two looks only she has in the key, and the line over the days with
 * what her calls earned and are still to bring (plans/95-calendar-week-line.md).
 *
 * Sentences only, each whole, with a blank where a name, a day, a time, a number or an amount is put in. The
 * functions that pick and fill one stand below the list. The names of days and the clock times are not here:
 * the reader's own device writes them. An amount is written "$38.04" in every language.
 *
 * Not here, because each already stands in another area and a sentence stands once: the calendar's frame, the
 * blocks of a call and of her own request, "Close" (the area "home-calendar"); "Remove" under a note (the area
 * "cards"); "Reminder" and "New reminder" (the area "reminders"); "You earned $40.00" in a call's row (the area "host-receipt", which only the server says: the server
 * writes that row's line whole). "This week" is also a button of the calendar she paints her hours on (the area
 * "hours-grid"): here it only ever begins one of the whole lines below.
 *
 * Not here either: the people who asked for a time, with Accept and Decline, and what a host is told about her
 * customer (the area "host-requests"), and the box of a reminder (the area "reminders").
 *
 * In this folder, importing nothing outside it, because the phone app reads it too.
 */
import type { HostedTotal } from "./calendar";
import { sentenceLanguage } from "./day-names";
import { HOME_WORDS, minutesSaid, type HomeWords } from "./home-words";
import { ENGLISH, type Language } from "./languages";
import { moneysText, moneyText } from "./money";
import { partsOf, say } from "./say";
import { sentenceParts, type SentencePart } from "./sentence-parts";

export const HOST_CALENDAR_WORDS = {
  // A time people asked her for: the one block that waits for her.
  /** On the block: how many asked, never who. ("Insights" counts her requests with the same sentence: `countSaid` in ./insights-words.ts.) */
  askBlock: "{count, plural, one {# request} other {# requests}}",
  /** The heading of the box the block opens. */
  askTitle: "{count, plural, one {# request waiting for my answer} other {# requests waiting for my answer}}",
  /** What a screen reader is told for the block. `day` and `time`: written by her own device, "Friday, November 20" and "2:00 PM". */
  askSaid: "{day}, {time}, {count, plural, one {# request waiting for my answer} other {# requests waiting for my answer}}",
  /** On the website, in the box, when the people who asked could not be drawn in it: the way to her list of requests. */
  answerOnPage: "Answer on the requests page",
  /** In the key under the days. */
  keyAsk: "Waiting for my answer",

  // A time she is keeping for one person.
  /** On the dotted block. `name`: the person's first name. */
  keptBlock: "Kept: {name}",
  /** What a screen reader is told for the block. */
  keptSaid: "{day}, {time}, a time I am keeping for {name}",
  /** The heading of its box. */
  keptTitle: "A time I am keeping",
  /** In the box, under its time and the person's name. `minutes`: how long the kept time is. */
  keptLine: "{minutes, plural, one {# minute} other {# minutes}}, kept for {name}: nobody else can book this time. You can remove it under “Available hours”.",
  /** The box's button, to the page of her hours. */
  openHours: "Open Available hours",
  /** In the key under the days. */
  keyKept: "Kept for one person",

  // A note she wrote for a day about one customer. Its mark says only whom it is about: hosts show their screen.
  /** The mark in the thin row over the hours, and the link in the list view. `name`: the customer's first name. */
  noteBlock: "Note: {name}",
  /** What a screen reader is told for that mark. `day`: "Friday, November 20". */
  noteSaid: "My note about {name} for {day}",
  /** The heading of the note's box. */
  noteTitle: "My note",
  /** Over the note's text, once it is open. */
  noteHead: "Note about {name} · {day}",

  // A reminder of her own (plans/159): a bell and whom it is about, never her words. (The box's heading "Reminder"
  // and "New reminder" for the "+" beside the arrows are her reminders' own words: the area "reminders".)
  /** What a screen reader is told for a reminder's mark: about nobody, and with whom it is about ("Sam", "Sam +1"). */
  reminderSaid: "Reminder, {day}",
  reminderNamedSaid: "Reminder: {mark}, {day}",

  // What a finished call she hosted earned.
  /** In a call's row, while part of its money is still to be charged. (Once all of it is charged: "You earned {amount}", the area "host-receipt".) */
  earnedSoFar: "You earned {amount} so far",
  /** On the call's block: the amount first, so it is what stays when the block is narrow. "<b>…</b>": drawn in bold. `name`: the customer's first name. */
  earnedBlock: "<b>{amount}</b> {name}",
  earnedBlockSoFar: "<b>{amount}</b> so far {name}",
  /** What a screen reader is told for that block. `length`: "30 minutes". */
  earnedSaid: "{day}, {time}, {length}, {name}, I host, finished, earned {amount}",
  earnedSaidSoFar: "{day}, {time}, {length}, {name}, I host, finished, earned {amount} so far",

  /**
   * The line over the days (plans/95; the founder's decisions of 7 December 2026): how many calls she hosts in the
   * days in view, what they earned and what they are still to bring. One whole line for each thing it can say.
   * An amount that is nothing is never said, so there is no line with "$0.00"; "hosted" only when every call in
   * view is over and nothing is still to come. `week`: the seven days that hold today.
   */
  week: {
    calls: "This week: {calls, plural, one {# call} other {# calls}}",
    hosted: "This week: {calls, plural, one {# call hosted} other {# calls hosted}}",
    earned: "This week: {calls, plural, one {# call} other {# calls}}, <b>{earned}</b> earned",
    hostedEarned: "This week: {calls, plural, one {# call hosted} other {# calls hosted}}, <b>{earned}</b> earned",
    scheduled: "This week: {calls, plural, one {# call} other {# calls}}, <b>{scheduled}</b> scheduled",
    earnedScheduled: "This week: {calls, plural, one {# call} other {# calls}}, <b>{earned}</b> earned, <b>{scheduled}</b> scheduled",
  },
  /** The same for another week ("These 7 days") and where three days are drawn ("These 3 days"). */
  days: {
    calls: "{days, plural, one {This # day} other {These # days}}: {calls, plural, one {# call} other {# calls}}",
    hosted: "{days, plural, one {This # day} other {These # days}}: {calls, plural, one {# call hosted} other {# calls hosted}}",
    earned: "{days, plural, one {This # day} other {These # days}}: {calls, plural, one {# call} other {# calls}}, <b>{earned}</b> earned",
    hostedEarned: "{days, plural, one {This # day} other {These # days}}: {calls, plural, one {# call hosted} other {# calls hosted}}, <b>{earned}</b> earned",
    scheduled: "{days, plural, one {This # day} other {These # days}}: {calls, plural, one {# call} other {# calls}}, <b>{scheduled}</b> scheduled",
    earnedScheduled: "{days, plural, one {This # day} other {These # days}}: {calls, plural, one {# call} other {# calls}}, <b>{earned}</b> earned, <b>{scheduled}</b> scheduled",
  },
  /** When not every call around these days could be loaded: the sums are of the ones that were. "<line></line>": the line above, whichever it is. */
  fromShown: "<line></line> from the calls shown",
  /** Everything she has earned as a host, as one sum (calls, and whatever else she earned here: the sentence names none of it): after the line above, or alone when no call of hers is in view. */
  allTime: "All time: <b>{amount}</b> earned",
} as const;

export type HostCalendarWords = typeof HOST_CALENDAR_WORDS;

/** What the calendar says to a host, as one screen hands it over: this area as its reader gets it, and "Remove" under a note (the saved cards' word). */
export type HostCalendarSaid = { words: HostCalendarWords; remove: string };

/** That, put together from the areas "host-calendar" and "cards" as a page or a screen has them. Only the one word of "cards" is taken: the website sends this to the browser. */
export function hostCalendarSaid(calendar: HostCalendarWords, cards: { remove: string }): HostCalendarSaid {
  return { words: calendar, remove: cards.remove };
}

/** The sentences here that a day, a time or a length is put into. */
export type DatedHostSentence = "askSaid" | "keptSaid" | "noteSaid" | "noteHead" | "reminderSaid" | "reminderNamedSaid" | "earnedSaid" | "earnedSaidSoFar";

/**
 * The language a day or a clock time put INTO one of these sentences is written in: the reader's, once the
 * sentence is translated; English while it still waits in English, so that nobody is told "Freitag, 20. November,
 * 2 requests waiting for my answer" (`sentenceLanguage`, ./day-names.ts). The screen writes the day itself, with
 * its own device: it asks here which way.
 */
export function insideHostSaid<Name extends DatedHostSentence>(words: Pick<HostCalendarWords, Name>, name: Name, language: Language): Language {
  return sentenceLanguage(words[name], HOST_CALENDAR_WORDS[name], language);
}

/** "2 requests": the words on the block of a time people asked her for. */
export function askBlockSaid(words: Pick<HostCalendarWords, "askBlock">, count: number, language: string): string {
  return say(words.askBlock, { count }, language);
}

/** "2 requests waiting for my answer": the heading of that block's box. */
export function askTitleSaid(words: Pick<HostCalendarWords, "askTitle">, count: number, language: string): string {
  return say(words.askTitle, { count }, language);
}

/** What a screen reader is told for that block: "Friday, November 20, 2:00 PM, 2 requests waiting for my answer". */
export function askSaid(words: Pick<HostCalendarWords, "askSaid">, values: { day: string; time: string; count: number }, language: string): string {
  return say(words.askSaid, values, language);
}

/** What a screen reader is told for the block of a time she keeps: "Friday, November 20, 2:00 PM, a time I am keeping for Ben Okafor". */
export function keptSaid(words: Pick<HostCalendarWords, "keptSaid">, values: { day: string; time: string; name: string }, language: string): string {
  return say(words.keptSaid, values, language);
}

/** The line in that block's box: "30 minutes, kept for Ben Okafor: nobody else can book this time. …". */
export function keptLineSaid(words: Pick<HostCalendarWords, "keptLine">, minutes: number, name: string, language: string): string {
  return say(words.keptLine, { minutes, name }, language);
}

/** What a screen reader is told for a reminder's mark: "Reminder: Sam +1, Friday, November 20", or without a name for one about nobody. */
export function reminderSaid(words: Pick<HostCalendarWords, "reminderSaid" | "reminderNamedSaid">, mark: string, day: string, language: string): string {
  return mark ? say(words.reminderNamedSaid, { mark, day }, language) : say(words.reminderSaid, { day }, language);
}

/** Which of the two reminder sentences that is: for the screen to ask `insideHostSaid` how its day is written. */
export const reminderSaidName = (mark: string): "reminderSaid" | "reminderNamedSaid" => (mark ? "reminderNamedSaid" : "reminderSaid");

/** What a call earned its host, as her row is sent it: the amount in words, and whether part of the call's money is still to be charged. */
type Earned = { text: string; soFar: boolean };

/** The words on the block of a finished call she hosted, in the parts they are drawn in: the amount in bold, then whom the call was with. */
export function earnedBlockParts(words: Pick<HostCalendarWords, "earnedBlock" | "earnedBlockSoFar">, earned: Earned, name: string, language: string): SentencePart[] {
  return sentenceParts(earned.soFar ? words.earnedBlockSoFar : words.earnedBlock, { amount: earned.text, name }, {}, language);
}

/** Which sentence a screen reader is told for that block: for the screen to ask `insideHostSaid` how its day is written. */
export const earnedSaidName = (earned: Earned): "earnedSaid" | "earnedSaidSoFar" => (earned.soFar ? "earnedSaidSoFar" : "earnedSaid");

/**
 * What a screen reader is told for that block: "Friday, November 20, 2:00 PM, 30 minutes, Ben, I host, finished,
 * earned $38.04". `length`: the call's minutes, or the server's own words for a call without a length. The
 * minutes are said in the language of the sentence they stand in: English while it waits (`home`: the area
 * "home" as the reader gets it, whose "30 minutes" this is).
 */
export function earnedCallSaid(
  words: Pick<HostCalendarWords, "earnedSaid" | "earnedSaidSoFar">,
  home: Pick<HomeWords, "minutes">,
  earned: Earned,
  values: { day: string; time: string; length: { minutes: number } | string; name: string },
  language: Language,
): string {
  const name = earnedSaidName(earned);
  const inside = insideHostSaid(words, name, language);
  const length = typeof values.length === "string" ? values.length : inside === ENGLISH ? minutesSaid(HOME_WORDS, values.length.minutes, ENGLISH) : minutesSaid(home, values.length.minutes, language);
  return say(words[name], { day: values.day, time: values.time, length, name: values.name, amount: earned.text }, language);
}

/** The line over the days, in the parts it is drawn in: what her calls of the days in view come to, and everything she has earned. Between the two the screen puts " · ". */
export type WeekLine = { days: SentencePart[] | null; allTime: SentencePart[] | null };

/**
 * The words of that line, for the website and the phone apps alike (plans/95, the founder's decisions of
 * 7 December 2026): "This week: 2 calls, $10.00 scheduled · All time: $1,240.00 earned".
 *
 * - An amount that is nothing is never said: no "$0.00 earned".
 * - Money still to come is "scheduled"; it becomes "earned" when the card is charged.
 * - "hosted" only when every call in view is over and nothing is still to come.
 * - "This week" for the seven days that hold today, "These 7 days" for another week, "These 3 days" where three
 *   days are shown.
 * - `allTime`: everything she has earned as a host, as one sum (calls, members' months, tips, contributions: the
 *   sentence names none of them, so the phone apps may carry it); it is said alone when no call of hers is in view.
 *   A number is US-dollar cents; a text is the amount already written, which a host who earned in two moneys is
 *   handed ("$80.00 + A$40.00": `allTimeHanded` in ./calendar.ts). Nothing, or an empty text, is not said.
 * - `cut`: not every call around these days could be loaded, and the sums are of the ones that were.
 * - Two moneys are never added (plans/182-a-hosts-own-currency.md, rule 4; part 12). A host who has calls in two
 *   reads both in the place of the one amount, the money of her price today first: "$80.00 + A$40.00 earned". The
 *   sentences are the same ones; only the amount in them is written from a list.
 *
 * Null when there is nothing to say at all.
 */
export function weekLine(
  words: Pick<HostCalendarWords, "week" | "days" | "fromShown" | "allTime">,
  total: HostedTotal | null,
  view: { days: number; holdsToday: boolean },
  allTimeEarned: number | string | null,
  cut: boolean,
  language: string,
): WeekLine | null {
  const allTimeAmount = typeof allTimeEarned === "number" ? (allTimeEarned > 0 ? moneyText(allTimeEarned) : null) : allTimeEarned || null;
  const allTime = allTimeAmount ? sentenceParts(words.allTime, { amount: allTimeAmount }, {}, language) : null;
  if (!total) return allTime ? { days: null, allTime } : null;
  // (Only a sum above nothing is an amount to say, in each money as it was for the one.)
  const [earnedSums, scheduledSums] = [total.earned, total.scheduled].map((sums) => sums.filter((one) => one.cents > 0));
  const earned = earnedSums.length > 0;
  const scheduled = scheduledSums.length > 0;
  const hosted = total.over && !scheduled;
  const name = scheduled ? (earned ? "earnedScheduled" : "scheduled") : hosted ? (earned ? "hostedEarned" : "hosted") : earned ? "earned" : "calls";
  const thisWeek = view.days === 7 && view.holdsToday;
  const values = { calls: total.calls, days: view.days, earned: moneysText(earnedSums), scheduled: moneysText(scheduledSums) };
  const sentence = (thisWeek ? words.week : words.days)[name];
  if (!cut) return { days: sentenceParts(sentence, values, {}, language), allTime };
  // "… from the calls shown" around the line makes one sentence of two. It is written in ONE language: where only
  // one of the two is translated yet, both are said in English ("Aus den gezeigten Gesprächen: This week: …" never).
  const english = (thisWeek ? HOST_CALENDAR_WORDS.week : HOST_CALENDAR_WORDS.days)[name];
  const whole = sentenceLanguage(sentence, english, language as Language) === sentenceLanguage(words.fromShown, HOST_CALENDAR_WORDS.fromShown, language as Language);
  return { days: aroundLine(whole ? words.fromShown : HOST_CALENDAR_WORDS.fromShown, sentenceParts(whole ? sentence : english, values, {}, whole ? language : ENGLISH)), allTime };
}

/**
 * The line with what stands around it: the parts of `line` where the sentence has its mark, the sentence's own
 * words before and after. A sentence that lost its mark says nothing about the line: the line then stands alone,
 * never dropped.
 */
function aroundLine(sentence: string, line: SentencePart[]): SentencePart[] {
  const parts = partsOf(sentence);
  if (!parts.some((part) => typeof part !== "string" && part.mark === "line")) return line;
  return parts.flatMap((part): SentencePart[] => (typeof part === "string" ? (part === "" ? [] : [part]) : part.mark === "line" ? line : part.text === "" ? [] : [part.text]));
}
