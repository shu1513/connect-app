/**
 * The sentences of the home page of someone who is signed in, without its calendar
 * (plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2c): the greeting, the card of the next
 * call with its countdown, "Upcoming calls", "My requests", the green row "… is available now", "Hosts I
 * follow", and what the page says when no call is coming. The website and the phone apps say them alike.
 * The functions that pick and fill a sentence stand beside the object; the ones that need a booking's
 * record are in ./words.ts and ./rules.ts.
 *
 * Not here, on purpose: the calendar (piece 2d), what only a host reads on this page (part 3), member time
 * and the refund row (part 4), and the news from diaries, which the phone apps must never be handed.
 *
 * In this folder, importing only from it, because the phone app reads it too.
 */
import { partsOf, say } from "./say";
import { sentenceParts, type SentencePart } from "./sentence-parts";

export const HOME_WORDS = {
  // The greeting: in the website's top bar on the home page, and the title of the apps' home screen.
  hello: "Hello",
  helloName: "Hello, {name}",

  // The page itself.
  /** What a screen reader says for the search box of someone with nothing on the page yet. */
  searchLabel: "Find a host by name, handle or social media name",
  /** To someone whose account is paused. `<why>…</why>`: the link to the page that says why. */
  paused: "Your account is paused: you can look, but not book, host or join calls. <why>Why, and what to do</why>",
  /** No call is coming. To a paused person, who may not ask anyone: */
  noCall: "You have no call coming up.",
  /** And to everyone else who has asked somebody before: */
  noCallFind: "You have no call coming up. Find a host to ask for one.",
  /** The heading over the calendar. */
  calendar: "My calendar",
  /** What a screen reader calls the column with "Hosts I follow" and "Suggested hosts". */
  hostsSide: "Hosts",
  /**
   * The heading of the list of calls that are over, on the page "My calls" and in the phone apps' place of that name
   * (the server sends it to the apps as the list's title). The link to that page at the foot of the column reads
   * "My calls" (the area "call", `myCalls`; plans/177-automatic-refund-row-and-my-calls.md, part 2).
   */
  pastCalls: "Past calls",
  /** The other link at the foot of that column. */
  peopleTalked: "People I have talked to",

  // The card of the next call, shown from 15 minutes before its start.
  startsSoon: "Your call starts soon",
  /** From the booked start on. */
  timeHasCome: "It is time for your call",
  /** A call's length, after its date and time: "30 minutes". Never turned into hours. */
  minutes: "{minutes, plural, one {# minute} other {# minutes}}",
  /** Said only to someone whose coming calls are of both kinds, hosted and booked. */
  hosting: "I host this call",
  /** While the page asks the server whether the room is open. */
  checking: "Checking…",
  roomOpen: "The room is open",
  /** Under "The room is open". `clock`: a running clock, "1:36". */
  startsIn: "The call starts in {clock}.",
  /** `ago`: "just now", "3 minutes ago" (the small words). */
  startWas: "The booked start was {ago}.",
  startsNow: "The call starts now.",
  enterRoom: "Enter the room",
  /** The countdown. `<b>…</b>`: the large letters. `when`: "in 3 days" (the small words), or `inClock` below. */
  canEnter: "You can enter <b>{when}</b>",
  /** In the last hour, with a running clock: "in 12:34". */
  inClock: "in {clock}",
  opensBefore: "The room opens {minutes, plural, one {# minute} other {# minutes}} before the start.",
  /** The button to the call's own page: as the website says it, and as the phone apps say it. */
  openCall: "Open the call",
  openThisCall: "Open this call",
  // The same card while the price of the call is not held on the customer's card yet. Nothing is paid before a
  // call, so these speak of the card and of a hold, never of paying. To the call's host:
  waitingForCard: "Waiting for {name} to confirm their card",
  nobodyCanEnter: "Nobody can enter until the price of the call is held on their card.",
  // And to its customer, the only one who can do something about it:
  cardNotConfirmed: "Your card is not confirmed yet",
  heldBeforeEntering: "The price of the call is held on your card before anyone can enter. You are charged after the call.",
  confirmCard: "Confirm my card",

  // "Upcoming calls".
  upcoming: "Upcoming calls",
  /** The name of the way to a call or a request, as the phone apps are sent it. */
  open: "Open",
  /** What a screen reader says for the arrow at the end of a row: "Open: Emma". */
  openNamed: "Open: {name}",
  /** Under the list, when there are more calls than it shows. */
  moreCalls: "More calls are on your calendar.",
  /** On a booked call the other person proposed to move. The sentence itself is the link to the times. */
  asksToMove: "{name} asks to move this call",

  // "My requests".
  requests: "My requests",
  /** A request still at its card step: it was not sent (or, for a time the host kept, not booked). */
  cardNotSaved: "Not finished yet",
  /** The way to that card step. */
  finishCard: "Finish",
  /** A request that waits for the host's answer: the word after its date and time. */
  pending: "Pending",
  /**
   * A time a host set aside for the person: a row of its own near the top, pressed whole (the founder, 24 December
   * 2026). `<b>…</b>`: her name, in bold. `<when></when>`: the time, written by the person's own device.
   */
  setAside: "<b>{name}</b> set aside <when></when> just for you",
  /**
   * A membership paused because the host's hours had no room, and there is room again
   * (plans/191-members-when-dates-are-taken-off.md, rule 3): the row, its button (it opens the membership's page,
   * where "Resume" is), and what a screen reader says of its "×".
   */
  // (The founder, 29 December 2026: it says why, and that the openings may go. "New openings" and not "more hours": room also comes back when another member leaves.)
  roomBack: "<b>{name}</b> has new openings. Resume your membership while they are still available.",
  roomBackResume: "Resume",
  roomBackAway: "Put this notice away",
  /**
   * The same time as a row among the requests, with its link: only a phone app built before that day still draws
   * it so ("Book it" was not understood, and the row read as if the person had asked).
   */
  keeping: "Keeping <when></when> for you",
  bookIt: "Book it",
  /** Times a host proposed in place of a request: the time that was asked for, which she cannot do. */
  cannotDo: "Cannot do <when></when>.",
  /** The link to those times. */
  proposedOther: "Proposed other times",
  /** A proposal with no request behind it, which cannot exist; kept for the row that would draw it. */
  proposed: "Proposed another time",
  /** How a request that got a "no" in the last 24 hours ended. Never that someone else was chosen. */
  ended: {
    declined: "The host could not take it",
    timeTaken: "The host is no longer available at that time",
    ranOut: "Ended without an answer",
    memberTime: "The member time for it was no longer there",
  },

  // The green row on top: a host the person pressed "Notify me" for is available now, inside the hours they marked.
  availableNow: "{name} is available now",
  /** What a screen reader says for the row's "×". */
  hideAvailableNow: 'Hide "{name} is available now"',

  // "Hosts I follow".
  followed: "Hosts I follow",
  /** The way to the whole list; with the number when not every host is shown here: "See all 12". */
  seeAll: "See all",
  seeAllCount: "See all {count}",
  /** What a screen reader says for a host's week bars: "Open times: Thu, Sat". */
  openTimes: "Open times: {days}",
  /** Two day names in a row: "Thu, Sat". With more, `before` is the row so far. */
  list: "{before}, {next}",

  // What the phone apps say for someone who listens to the screen.
  /** The arrow at the end of a call's row. */
  openCallWith: "Open: my call with {name}",
  /** The arrow at the end of a request's row. `when`: its date and time. */
  openRequestTo: "Open: my request to {name}, {when}",
  /** "Finish" in a request's row. */
  finishRequestTo: "Finish: my request to {name}",
  /** A step in a row ("Cancel request", "Book it"): the step's own words, the host, and what the row is about. */
  stepNamed: "{step}: {name}, {about}",
  /** A host's name before what stands at the right of her row: "Maya Chen. Available now". */
  named: "{name}. {label}",
} as const;

export type HomeWords = typeof HOME_WORDS;

/** "Hello, Sam"; "Hello" for someone whose first name is not known. */
export function greetingSaid(words: Pick<HomeWords, "hello" | "helloName">, firstName: string, language: string): string {
  return firstName ? say(words.helloName, { name: firstName }, language) : words.hello;
}

/** A call's length as a row says it: "30 minutes", "75 minutes". */
export function minutesSaid(words: Pick<HomeWords, "minutes">, minutes: number, language: string): string {
  return say(words.minutes, { minutes }, language);
}

/**
 * The line over the home page's search box when no call is coming. `nothingYet`: the person follows nobody and
 * has asked nobody; they get no line at all, only the search box, whose own hint says what to do (the founder,
 * 2026-12-11). `paused`: a paused person may not ask anyone, so the line does not invite them to
 * (plans/61-walk-findings.md).
 */
export function noCallWords(words: Pick<HomeWords, "noCall" | "noCallFind">, nothingYet: boolean, paused = false): string | null {
  if (paused) return words.noCall;
  return nothingYet ? null : words.noCallFind;
}

/**
 * "You can enter" and how long until then, in parts: plain words, and the large letters as `{ bold }`.
 * `left`: what `countdownWords` (./rules.ts) answered, a sentence of the small words or a running clock.
 */
export function canEnterParts(words: Pick<HomeWords, "canEnter" | "inClock">, left: { text: string; everySecond: boolean }, language: string): SentencePart[] {
  return sentenceParts(words.canEnter, { when: left.everySecond ? say(words.inClock, { clock: left.text }, language) : left.text }, {}, language);
}

/**
 * What stands before and after the moment in a sentence with `<when></when>`: the phone apps are sent the two
 * and write the moment between them, on the phone's own clock. In a language that puts the moment first or
 * last, one of the two is empty. Words in bold (`<b>…</b>`, a name the app writes itself) are left out of both.
 */
export function aroundWhen(sentence: string): { before: string; after: string } {
  const parts = partsOf(sentence);
  const at = parts.findIndex((part) => typeof part !== "string" && part.mark === "when");
  const text = (some: typeof parts) => some.map((part) => (typeof part === "string" ? part : part.mark === "b" ? "" : part.text)).join("");
  return at === -1 ? { before: text(parts), after: "" } : { before: text(parts.slice(0, at)), after: text(parts.slice(at + 1)) };
}

/**
 * "Jordan Lee set aside Dec 29, 4:00 PM just for you" as the phone apps are sent it: the whole sentence in parts
 * (`said`: her name in bold, the moment for the phone to write), in whatever order the reader's language puts
 * them. `before` and `after` are what an app built on the row's first day knows: it writes her name, `before`, the
 * moment, `after`, always in that order. That is the English order, so the two stay the English halves in every
 * language: cut from a sentence that puts her name elsewhere, they would read broken in such an app.
 */
export function setAsideSaid(words: Pick<HomeWords, "setAside">, name: string, at: string, language: string): { before: string; after: string; said: SentencePart[] } {
  return { ...aroundWhen(HOME_WORDS.setAside), said: sentenceParts(words.setAside, { name }, { when: at }, language) };
}

/** The way to the whole list of followed hosts: "See all", or "See all 7" when not every host is shown. */
export function seeAllSaid(words: Pick<HomeWords, "seeAll" | "seeAllCount">, total: number, shown: number, language: string): string {
  return total > shown ? say(words.seeAllCount, { count: total }, language) : words.seeAll;
}

/** What a screen reader says for a week's bars: "Open times: Thu, Sat". `days`: the names of the open days, as they are shown. */
export function openTimesSaid(words: Pick<HomeWords, "openTimes" | "list">, days: readonly string[], language: string): string {
  const row = days.slice(1).reduce((before, next) => say(words.list, { before, next }, language), days[0] ?? "");
  return say(words.openTimes, { days: row }, language);
}
