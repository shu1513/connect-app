/**
 * What a host's reminders say, on the website and in the phone apps (plans/158-check-in.md,
 * plans/159-reminders-on-the-calendar.md; plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3r): the bell
 * of "Remind me to check in" on the page about one person, the yellow row on her home page from the reminder's day
 * on, and the box "Reminder" on her calendar. What the server refuses a reminder with is the area
 * "reminder-refusals" (src/lib/people/reminder-refusals.ts), which only the server says: the apps do not carry it.
 *
 * Sentences only, each whole, with a blank where a name or a day is put in. The functions that fill one stand
 * below the lists. The day rules and the limits of a reminder are in ./check-in.ts.
 *
 * Not here, because each already stands in another area and a sentence stands once: "Something went wrong. Please
 * try again." (the area "sign-in"), the word between two names ("Sam and Priya": the area "lists"), the comma of a
 * list with no "and", and "Done" beside a row (both the area "hours-grid", which first wrote them).
 *
 * In this folder, importing nothing outside it, because the phone app reads it too.
 */
import { plainDaySaid, sentenceLanguage } from "./day-names";
import { HOURS_GRID_WORDS } from "./hours-grid-words";
import { ENGLISH, type Language } from "./languages";
import { LIST_WORDS, listParts, listSaid, type ListSentences } from "./list-words";
import { say } from "./say";
import { SIGN_IN_WORDS } from "./sign-in-words";

export const REMINDER_WORDS = {
  /** What a screen reader hears for the bell. */
  bell: "Remind me to check in with {name}",
  /** The two choices behind the bell. */
  week: "Next week",
  month: "Next month",
  /** The line on a person's page while a reminder is set. `day`: "Dec 28". */
  set: "Reminder: {day}",
  remove: "Remove",
  /**
   * The row on her home page from that day on, for a reminder with no words of hers: "Check in with Sam", "Check in
   * with Sam and Priya". `names`: one name, or several said in a row.
   */
  due: "Check in with {names}",
  /** What a screen reader hears for "Done" in the apps, where it stands beside the row it is about. `what`: the row's words. */
  doneNamed: "Done: {what}",
  /** On her calendar (plans/159): the box's heading, and what its fields and buttons are called. */
  reminder: "Reminder",
  add: "New reminder",
  day: "Day",
  text: "What to remember",
  addPerson: "Add a person",
  name: "Name",
  /** What a screen reader hears for a person's chip in the box: a press takes them off. */
  takeOff: "Take {name} off",
  nobodyToAdd: "Nobody to add.",
  save: "Save",
  /** What the box says before anything is sent: nothing to keep, and a day that has passed. */
  needsSomething: "Write something or add a person.",
  notThisDay: "Pick today or a later day.",
} as const;
export type ReminderWords = typeof REMINDER_WORDS;

/**
 * Everything a reminder's parts are filled from, for one reader: the area itself, "Something went wrong. Please try
 * again." (the area "sign-in"), "Done" (the area "hours-grid"), how several names are said in a row (the area
 * "lists"), the same with commas only, and the reader's language.
 */
export type ReminderSaid = { words: ReminderWords; wentWrong: string; done: string; lists: ListSentences; commas: ListSentences; language: Language };

/**
 * The four sentences a list of names with no "and" is made of: two names and the last two of more are the comma
 * between the stretches of a date's hours (the area "hours-grid"), the first and the middle of a longer list are
 * the comma every list has (the area "lists"). Each stands once, there.
 */
export const commaList = (grid: Pick<typeof HOURS_GRID_WORDS, "hoursTwo" | "hoursEnd">, lists: Pick<ListSentences, "start" | "middle">): ListSentences => ({ two: grid.hoursTwo, start: lists.start, middle: lists.middle, end: grid.hoursEnd });

/** The same in English, as the code writes it: for the checks, and for a part that was handed no reader. */
export const REMINDER_ENGLISH: ReminderSaid = { words: REMINDER_WORDS, wentWrong: SIGN_IN_WORDS.wentWrong, done: HOURS_GRID_WORDS.done, lists: LIST_WORDS, commas: commaList(HOURS_GRID_WORDS, LIST_WORDS), language: ENGLISH };

/** "Remind me to check in with Sam". */
export const bellSaid = (said: ReminderSaid, name: string): string => say(said.words.bell, { name }, said.language);

/**
 * "Reminder: Dec 28". The day is written in the reader's language once the sentence is translated, and in English
 * while it still waits (`sentenceLanguage`). `own`: what the phone calls its own language, as for every day.
 */
export function reminderSetSaid(said: ReminderSaid, day: string, own?: string | null): string {
  return say(said.words.set, { day: plainDaySaid(day, "short", sentenceLanguage(said.words.set, REMINDER_WORDS.set, said.language), own) }, said.language);
}

/** "Take Sam off". */
export const takeOffSaid = (said: ReminderSaid, name: string): string => say(said.words.takeOff, { name }, said.language);

/** How the names inside "Check in with …" are joined: as the sentence's language joins them, English while it still waits. */
function dueNames(said: ReminderSaid): { lists: ListSentences; language: Language } {
  const language = sentenceLanguage(said.words.due, REMINDER_WORDS.due, said.language);
  return { lists: language === ENGLISH ? LIST_WORDS : said.lists, language };
}

/** "Check in with Sam", "Check in with Sam, Priya and Leo": the row of a reminder with no words of hers, as one text. */
export function dueSaid(said: ReminderSaid, names: readonly string[]): string {
  const { lists, language } = dueNames(said);
  return say(said.words.due, { names: listSaid(lists, names, language) }, said.language);
}

// A letter set aside for a program's own use: it stands where the names go while the sentence is cut around them.
const NAMES = "\uE002";

/**
 * The same row for a screen that draws each name itself (a name that is a link): the words around and between, and
 * each person's place in the list where their name stands. Three people in English give
 * ["Check in with ", 0, ", ", 1, " and ", 2]; a language may put words after the names, and those come too.
 */
export function dueParts(said: ReminderSaid, count: number): Array<string | number> {
  const { lists, language } = dueNames(said);
  const [before, after = ""] = say(said.words.due, { names: NAMES }, said.language).split(NAMES);
  return [before, ...listParts(lists, count, language), after].filter((part) => part !== "");
}

/**
 * The people under a reminder's own words, drawn name by name with commas only: [0, ", ", 1, ", ", 2]. They stand
 * alone, in no sentence, so the comma is the reader's language's at once.
 */
export const namesParts = (said: ReminderSaid, count: number): Array<string | number> => listParts(said.commas, count, said.language);

/**
 * "Done: Check in with Sam", for a screen reader. `what`: her own words as she wrote them, or the people of a
 * reminder with no words. "Check in with Sam and Priya" then stands INSIDE the sentence, so the two are written in
 * one language: where only one of them is translated yet, both are said in English.
 */
export function doneNamedSaid(said: ReminderSaid, what: string | { names: readonly string[] }): string {
  if (typeof what === "string") return say(said.words.doneNamed, { what }, said.language);
  const whole = sentenceLanguage(said.words.doneNamed, REMINDER_WORDS.doneNamed, said.language) === sentenceLanguage(said.words.due, REMINDER_WORDS.due, said.language);
  const from = whole ? said : REMINDER_ENGLISH;
  return say(from.words.doneNamed, { what: dueSaid(from, what.names) }, from.language);
}
