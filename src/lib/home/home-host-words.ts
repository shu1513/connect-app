/**
 * A host's half of Home, on the website and in the phone apps
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3r): the row of links under "Hosting", the heading
 * of the requests that wait for her, and the box "Follow up" with the people of "Haven't seen lately"
 * (plans/168-follow-up.md, plans/158-check-in.md part B).
 *
 * Sentences only, each whole, with a blank where a name, a day or a number is put in. The functions that fill one
 * stand below the list. The numbers of the rows are in ./follow-up.ts and ./not-lately.ts.
 *
 * Not here, because each already stands in another area and a sentence stands once: "Hosting" (the area "frame"),
 * "Available hours" (the area "hours"), "4 people are waiting for a time with you" (the area "hours-grid"),
 * "Close" (the area "home-calendar"), and a host's reminders (the area "reminders", ./reminder-words.ts).
 *
 * In this folder, importing nothing outside it, because the phone app reads it too.
 */
import { plainDaySaid, sentenceLanguage } from "./day-names";
import { ENGLISH, type Language } from "./languages";
import { nameIn, type NameIn } from "./person-words";
import { say } from "./say";

export const HOME_HOST_WORDS = {
  /** The links beside "Hosting" on the website's home page. */
  earnings: "Earnings",
  settings: "Hosting settings",
  page: "Your page",
  /** The heading of the requests that wait for her answer. It says what they are, and never what to do with them. */
  requests: "Requests for me",
  /** Under the first few times, when a host has more: the way to all of them. It is only there for several. */
  seeAll: "See all {count, plural, one {# request} other {# requests}}",
  /** The founder, 23 December 2026: not "Say thanks", which tells her what to do. */
  followUp: "Follow up",
  /** First "Haven't called lately"; the founder, 23 December 2026: 'Maybe should be "Haven't seen lately"'. Only an app from before the one box draws it. */
  lately: "Haven't seen lately",
  /** The line under a person's name: the day of their first call with her, or of their last. `day`: "Dec 21". */
  first: "First call {day}",
  last: "Last call {day}",
  /** The small button in each person's box: it says what a touch on the box does. */
  message: "Message",
  /** What a screen reader hears for a person's box: the button's word with the name, then the line under the name. */
  messageFirst: "Message {name}. First call {day}",
  messageLast: "Message {name}. Last call {day}",
  /** The same without the line: what an app from before these sentences is sent, which puts the line behind it itself. */
  messageTo: "Message {name}",
  /** What a screen reader hears for the "×" at a box's corner. */
  hide: "Take {name} off this list",
  /**
   * The small "i" beside the title (the founder, 23 December 2026): who is on the list, in two short points under a
   * line that leads in. "Suggested": it is a hint, nothing she has to do. It says who is here, and claims no result.
   * `days`: the days after a last call; a regular has a rhythm of his own, so the point says so.
   */
  aboutLabel: "About this list",
  aboutLead: "Suggested people to follow up with:",
  aboutFirst: "First call with me in the last week",
  aboutQuiet: "No call for more than {days, plural, one {# day} other {# days}}, or for longer than is usual for them",
  /** In the apps: the press of "Take calls again" got no answer that can be read. */
  liftNotKnown: "We could not confirm that. Pull down to see whether you are taking calls.",
} as const;
export type HomeHostWords = typeof HOME_HOST_WORDS;

/**
 * "Nov 2", and "Nov 2, 2025" for a day in another year than today's. The day is held together (its spaces do not
 * break): in a narrow box the line breaks before the day, never inside it. By the one writer of plain days
 * (plans/171, part 3, piece 3a): in the reader's language where one is handed in, with the year where that
 * language puts it.
 */
export function lastCallDayWords(day: string, today: string, language: Language = ENGLISH): string {
  return plainDaySaid(day, day.slice(0, 4) === today.slice(0, 4) ? "short" : "shortYear", language).replace(/ /g, "\u00a0");
}

/** "See all 12 requests". */
export const seeAllRequestsSaid = (words: Pick<HomeHostWords, "seeAll">, count: number, language: Language): string => say(words.seeAll, { count }, language);

/** A day inside one of the sentences: in the reader's language once the sentence is translated, in English while it still waits. */
const dayIn = (sentence: string, english: string, day: string, today: string, language: Language): string => lastCallDayWords(day, today, sentenceLanguage(sentence, english, language));

/** "First call Dec 21" for someone a day after their first call, "Last call Nov 2" for someone not seen lately. */
export function callLineSaid(words: Pick<HomeHostWords, "first" | "last">, kind: "first" | "last", day: string, today: string, language: Language): string {
  return say(words[kind], { day: dayIn(words[kind], HOME_HOST_WORDS[kind], day, today, language) }, language);
}

/** "Message Sam Rivera. First call Dec 21": a person's whole box, for a screen reader. */
export function messageLineSaid(words: Pick<HomeHostWords, "messageFirst" | "messageLast">, kind: "first" | "last", name: string, day: string, today: string, language: Language): string {
  const line = kind === "first" ? "messageFirst" : "messageLast";
  return say(words[line], { name, day: dayIn(words[line], HOME_HOST_WORDS[line], day, today, language) }, language);
}

/** "Message Sam Rivera". Someone without a name is handed in as a function, and called in the sentence's own language (`NameIn`, ./person-words.ts). */
export const messageToSaid = (words: Pick<HomeHostWords, "messageTo">, name: NameIn, language: Language): string => say(words.messageTo, { name: nameIn(name, words.messageTo, HOME_HOST_WORDS.messageTo, language) }, language);

/** "Take Sam Rivera off this list". */
export const hideSaid = (words: Pick<HomeHostWords, "hide">, name: string, language: Language): string => say(words.hide, { name }, language);

/** The two points of the "i": who is on the list. */
export const aboutLines = (words: Pick<HomeHostWords, "aboutFirst" | "aboutQuiet">, days: number, language: Language): string[] => [words.aboutFirst, say(words.aboutQuiet, { days }, language)];
