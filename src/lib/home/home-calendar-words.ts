/**
 * The sentences of "My calendar" on the home page (plans/171-the-app-in-your-language/02-a-customers-way.md,
 * piece 2d): the arrows and "Today", "Calendar" and "List", the blocks of a call and of a request the person
 * sent, what a screen reader is told for each, the key under the days, the list view with its day headings and
 * rows, the box a pressed block opens, "Nothing booked this week", and the small week beside a request. The
 * website and the phone apps say them alike. The functions that pick and fill a sentence stand beside the object.
 *
 * The names of days and months, the hours at the side and every clock time are not here: the reader's own
 * device writes them.
 *
 * Not here, on purpose: what only a host reads on the calendar (the times people asked her for, the times she
 * keeps, her notes and reminders, what a call earned, the line of the week's money: the area "host-calendar",
 * ./host-calendar-words.ts), and a member's booking (part 4).
 *
 * Sentences only. In this folder, importing only from it, because the phone app reads it too.
 */
import type { OwnStanding } from "./calendar";
import { sentenceLanguage } from "./day-names";
import type { HomeWords } from "./home-words";
import { ENGLISH, type Language } from "./languages";
import { say } from "./say";

export const HOME_CALENDAR_WORDS = {
  // Over the days.
  /** What a screen reader says for the two arrows, where seven days are drawn side by side. */
  weekBefore: "The week before",
  weekAfter: "The week after",
  /** The same where three days are drawn: a narrow window, and the phone apps. */
  threeBefore: "The three days before",
  threeAfter: "The three days after",
  /** The button between the arrows: back to the days that hold today. */
  today: "Today",
  /** In the phone apps, while the days asked for are on their way. */
  loadingDays: "Loading other days…",
  /** What a screen reader calls the two buttons "Calendar" and "List" on the website. */
  showAs: "How to show my calls",
  calendar: "Calendar",
  list: "List",
  /** What a screen reader says for those two buttons in the phone apps. */
  showCalendar: "Show as a calendar",
  showList: "Show as a list",
  /** More calls touch these days than are sent. `most`: how many are. */
  cut: "You have more than {most, plural, one {# call} other {# calls}} around these days, so some are not shown here.",
  /** On the website, under the plain list that stands there until the browser has drawn the calendar. */
  soon: "The calendar, which shows every week, appears here in a moment. If it does not, scripts (JavaScript) are switched off in your browser, and the calendar needs them.",
  /** The same when that list holds calls. */
  soonWithCalls: "These are your calls of the coming days. The calendar, which shows every week, appears here in a moment. If it does not, scripts (JavaScript) are switched off in your browser, and the calendar needs them.",

  // The hours, on the website: a small note at the upper or the lower edge when blocks are out of sight.
  earlier: "{count, plural, one {# earlier} other {# earlier}}",
  later: "{count, plural, one {# later} other {# later}}",
  /** What a screen reader says for those notes. A press brings the blocks into sight. */
  earlierSaid: "{count, plural, one {# earlier in the day, out of sight. Show.} other {# earlier in the day, out of sight. Show.}}",
  laterSaid: "{count, plural, one {# later in the day, out of sight. Show.} other {# later in the day, out of sight. Show.}}",

  // Days that hold nothing. (The button under these words is the search page's own name, "Find a host".)
  nothingBooked: "Nothing booked this week",

  // The blocks.
  /** On the dashed block of a request the person sent. `name`: the host's first name. */
  ownBlock: "Request: {name}",
  /**
   * What a screen reader is told for the block of a call. `day` and `time`: written by the person's own device,
   * "Friday, November 20" and "2:00 PM". `length`: "30 minutes". `name`: the other person.
   */
  callSaid: {
    booked: "{day}, {time}, {length}, {name}, I booked",
    bookedFinished: "{day}, {time}, {length}, {name}, I booked, finished",
    hosted: "{day}, {time}, {length}, {name}, I host",
    hostedFinished: "{day}, {time}, {length}, {name}, I host, finished",
  },
  /** The same for the block of a request the person sent: whom they asked, and how the request stands. */
  ownSaid: {
    card: "{day}, {time}, I asked {name} for a call, card details needed to send it",
    waiting: "{day}, {time}, I asked {name} for a call, waiting for the host's answer",
    keptCard: "{day}, {time}, I asked {name} for a call, card details needed to book it",
  },

  // The key under the days: what each look of a block means.
  keyHost: "I host",
  keyBooked: "I booked",
  keyOwn: "My request, not booked yet",

  // The list view.
  noCalls: "No calls in these days.",
  /** The heading over a day's rows: these two, or the day's own name. */
  dayToday: "Today",
  dayTomorrow: "Tomorrow",
  /** In a call's row, after its length and its money: the room can be entered. */
  openNow: "Open now",
  /** The call is over. In its row, and in the key under the days. */
  finished: "Finished",
  /** What a screen reader says for the arrow at the end of the row of a call that is over, on the website. */
  detailsNamed: "Details: {name}",
  /** The same in the phone apps, for a call that is not over and for one that is. */
  openCall: "Open my call with {name}",
  detailsOfCall: "Details of my call with {name}",
  /** How a request the person sent stands: under its time and the host's name, in its row and in its box. */
  ownLine: {
    card: "My request: card details needed to send it",
    waiting: "My request: waiting for the host's answer",
    keptCard: "My request: card details needed to book it",
  },
  /** What a screen reader says for that whole row in the phone apps. `when`: its date and time; `line`: one of the three above. */
  ownRowSaid: "{when}, {name}. {line}.",

  // The box a pressed block opens.
  /** What a screen reader says for the X that closes it. */
  close: "Close",
  /** Its heading, for a call. */
  callOver: "A call that is over",
  callHosted: "A call I host",
  callBooked: "A call I booked",
  /** The button of a call that is over, to its results. (For a call that is not over: "Open this call", of the area "home".) */
  seeDetails: "See the details",
  /** Its heading, for a request the person sent. */
  ownTitle: "A call I asked for",

  // The small week beside a request, on the website: a picture, so a screen reader is told what it shows.
  /** `from` and `to`: the first and the last day of that week, written by the person's own device ("Dec 6"). `count`: what else the person has that week. */
  stripSaid: "The week of this time in your calendar, {from} to {to}. {count, plural, =0 {Nothing else is booked that week.} one {One other time is taken that week.} other {# other times are taken that week.}}",
  /** The same when something the person has overlaps the time asked for. */
  stripSaidTaken: "The week of this time in your calendar, {from} to {to}. {count, plural, =0 {Nothing else is booked that week.} one {One other time is taken that week.} other {# other times are taken that week.}} Part of the time asked for is already taken.",
} as const;

export type HomeCalendarWords = typeof HOME_CALENDAR_WORDS;

/**
 * Everything the calendar says, as one screen hands it over: its reader's language, this area, the four
 * sentences of the area "home" that a call's row shares with the rest of the page ("30 minutes", "I host this
 * call", "Open: Emma", "Open this call"), and the search page's name for the button of days that hold nothing.
 */
export type HomeCalendarSaid = { language: Language; calendar: HomeCalendarWords; row: Pick<HomeWords, "minutes" | "hosting" | "openNamed" | "openThisCall">; findHost: string };

/** That, put together from the areas "home-calendar", "home" and "search" as a page or a screen has them. Only the four sentences of "home" are taken: the website sends this to the browser. */
export function homeCalendarSaid(language: Language, calendar: HomeCalendarWords, home: HomeCalendarSaid["row"], search: { title: string }): HomeCalendarSaid {
  return { language, calendar, row: { minutes: home.minutes, hosting: home.hosting, openNamed: home.openNamed, openThisCall: home.openThisCall }, findHost: search.title };
}

/** Which of a call's two sides the person is on, and whether the call is over: the three looks of a block, and what is said of each. */
type CallSide = { hosting: boolean; finished: boolean };

/**
 * What a screen reader is told for the block of a call: "Friday, November 20, 2:00 PM, 30 minutes, Ben, I
 * booked". (A finished call that earned its host something has a sentence of its own: `earnedCallSaid`, ./host-calendar-words.ts.)
 */
export function callBlockSaid(
  words: Pick<HomeCalendarWords, "callSaid">,
  call: CallSide,
  /** `length`: the words as they are, or a writer that is told the language of the sentence they stand in: English while that sentence still waits, so "30 Minuten" never stands in an English sentence. */
  values: { day: string; time: string; length: string | ((inside: Language) => string); name: string },
  language: string,
): string {
  const name = call.hosting ? (call.finished ? "hostedFinished" : "hosted") : call.finished ? "bookedFinished" : "booked";
  const sentence = words.callSaid[name];
  const length = typeof values.length === "string" ? values.length : values.length(sentenceLanguage(sentence, HOME_CALENDAR_WORDS.callSaid[name], language as Language));
  return say(sentence, { ...values, length }, language);
}

/** The heading of the box a call's block opens. A call that is over says only that, whoever hosted it. */
export function callTitle(words: Pick<HomeCalendarWords, "callOver" | "callHosted" | "callBooked">, call: CallSide): string {
  return call.finished ? words.callOver : call.hosting ? words.callHosted : words.callBooked;
}

/** The heading over a day's rows in the list view: "Today", "Tomorrow", or the day's own name as the device writes it. */
export function dayHeading(words: Pick<HomeCalendarWords, "dayToday" | "dayTomorrow">, day: string, today: string, tomorrow: string, name: string): string {
  return day === today ? words.dayToday : day === tomorrow ? words.dayTomorrow : name;
}

/**
 * A request the person sent: how it stands as the server named it (`standing`), and the same in English words that
 * begin with a small letter (`words`). `line`, `said`: for a standing without a name, the server's own two whole
 * sentences in the reader's language (plans/171, part 4, piece 4c).
 */
type OwnAskStanding = { standing?: OwnStanding | null; words: string; line?: string | null; said?: string | null };

/** The standing, when it is one this copy of the sentences knows. (A phone app may be older than the server.) */
const knownStanding = (sentences: object, ask: OwnAskStanding): OwnStanding | null => (ask.standing && Object.hasOwn(sentences, ask.standing) ? ask.standing : null);

/**
 * "My request: waiting for the host's answer": how a request the person sent stands, in its row and in its box.
 *
 * A standing the server did not name is one: a member's booking whose month is being paid. The server sends its
 * sentence whole, in the reader's language (`ask.line`; plans/171, part 4, piece 4c). Without one (a server from
 * before that), it is said as it always was, from the server's English words.
 */
export function ownLineSaid(words: Pick<HomeCalendarWords, "ownLine">, ask: OwnAskStanding): string {
  const standing = knownStanding(words.ownLine, ask);
  return standing ? words.ownLine[standing] : (ask.line ?? `My request: ${ask.words}`);
}

/** What a screen reader is told for the block of such a request: "Friday, November 20, 2:00 PM, I asked Maya for a call, waiting for the host's answer". */
export function ownBlockSaid(words: Pick<HomeCalendarWords, "ownSaid">, ask: OwnAskStanding, values: { day: string; time: string; name: string }, language: string): string {
  const standing = knownStanding(words.ownSaid, ask);
  if (standing) return say(words.ownSaid[standing], values, language);
  // (A member's booking, as above: the server's own sentence, with its blanks filled here.)
  return ask.said ? say(ask.said, values, language) : `${values.day}, ${values.time}, I asked ${values.name} for a call, ${ask.words}`;
}

/** The small week beside a request (src/components/slot-strip.tsx), as one screen hands it its words: the reader's language, and the two sentences a screen reader is told. */
export type SlotStripSaid = { language: Language; words: Pick<HomeCalendarWords, "stripSaid" | "stripSaidTaken"> };

/** That, from the area "home-calendar" as a page has it. Only the two sentences are taken: the website sends this to the browser. */
export function slotStripSaid(language: Language, calendar: SlotStripSaid["words"]): SlotStripSaid {
  return { language, words: { stripSaid: calendar.stripSaid, stripSaidTaken: calendar.stripSaidTaken } };
}

/** For a screen whose own sentences have not been moved yet (plans/171): the small week in English, as the rest of that screen. */
export const SLOT_STRIP_ENGLISH: SlotStripSaid = slotStripSaid(ENGLISH, HOME_CALENDAR_WORDS);

/**
 * What a screen reader is told for the small week beside a request: which week it is, how many other times the
 * person has in it, and, with `taken`, that one of them overlaps the time asked for.
 */
export function stripSaid({ language, words }: SlotStripSaid, week: { from: string; to: string; count: number }, taken: boolean): string {
  return say(taken ? words.stripSaidTaken : words.stripSaid, week, language);
}
