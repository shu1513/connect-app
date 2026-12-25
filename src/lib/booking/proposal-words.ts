/**
 * The sentences of "Propose another time" with every time that works (plans/131-propose-all-free-times.md): the
 * host's form on a waiting request, the page on which the person chooses, and the messages. Few words: the calendar
 * shows the rest (the founder, 13 December 2026: users should not have to read extra text).
 */
import { CARDS_WORDS } from "@/lib/home/cards-words";
import { sentenceLanguage } from "@/lib/home/day-names";
import { HOME_CALENDAR_WORDS } from "@/lib/home/home-calendar-words";
import { aroundWhen, HOME_WORDS } from "@/lib/home/home-words";
import { HOST_WORDS } from "@/lib/home/host-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { INVITE_PAGE_WORDS } from "@/lib/home/invite-words";
import { PROPOSE_FORM_WORDS, type ProposeFormWords } from "@/lib/home/propose-draft";
import { LENGTH_WORDS } from "@/lib/home/length-words";
import { say, type BlanksOf, type Values } from "@/lib/home/say";
import { TIME_WORDS, type TimeWords } from "@/lib/home/time-words";
import { ZONE_WORDS, zoneName, zoneSaid } from "@/lib/home/zone-list";
import { INVITE_REFUSALS } from "./invite-refusals";
import { PROPOSAL_REFUSALS, type ProposalRefusals } from "./proposal-refusals";
import { INVITE, PROPOSAL } from "./proposal-rules";
import { REQUEST_REFUSALS } from "./request-refusals";
import { TIMES_EMAIL, TIMES_EMAIL_TERMS, timesEmailIn, type TimesEmailSet } from "./times-email-words";

/**
 * "Propose another time" on a waiting request, and the page of one proposal, as sentences
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3p; the area "proposal"). A host writes a proposal
 * and a customer answers it, so both read these, each in their own language.
 *
 * Sentences only. `{name}`, `{host}`, `{other}`: a person's name. `{zone}`: a time zone's name. "<when></when>": a
 * moment the reader's own device writes in its own time zone. The functions that pick and fill one are below
 * (`formSaid`, `overSaid`, `sentOverSaid`, `aroundMoment`).
 *
 * Not here, because each stands once: "Close" (the area "home-calendar"), "Remove" (the area "cards"), "Open" (the
 * area "home"), the line of one marked time (the area "propose-form", src/lib/home/propose-draft.ts), what a step is
 * refused with (the area "proposal-refusals", ./proposal-refusals.ts), and the messages the app writes to a person
 * about a proposal, which are written in the RECEIVER's language (the areas "times-email" and "times-email-terms",
 * ./times-email-words.ts; plans/171, part 5, piece 5c).
 */
export const PROPOSAL_PAGE_WORDS = {
  // --- The host's form on a waiting request
  /** The form's title, in its box on the website and on its own screen in the apps (plans/156-propose-in-its-own-box.md). */
  boxTitle: "Propose another time to {name}",
  /**
   * What "Send" offers by itself, and on which clock the times are. Not on show since 21 December 2026 (the founder:
   * "seems unnecessary"): the time zone stands beside the month and the key says the rest. Still read to someone who
   * cannot see the calendar, shown where the calendar is not drawn (no script), and sent to phone apps installed
   * before that day, which show it.
   */
  included: "Your open hours are already included. Times are in your calendar's time zone, {zone}.",
  /** Only for phone apps installed before 21 December 2026, which show this sentence over the calendar. The line under the calendar says it now (`noExtra`). */
  howTouch: "Tap the calendar to add another hour, for this person only.",
  /** The typed way to add a time was removed on 16 December 2026 (the founder). These words still go to phone apps installed before that, which show it and refuse a page without them. */
  typedLegend: "Or type a time to add:",
  typedDay: "Day",
  typedFrom: "From",
  typedTo: "To",
  typedAdd: "Add",
  typedWrong: "Choose a day you can still be booked on, and a start and an end at least {minutes, plural, one {# minute} other {# minutes}} apart.",
  /**
   * The key, over the calendar: two short names (the founder, 21 December 2026: "maybe just 'My open hours' and
   * 'time made just for …'"; the words are mine). "Extra" says both that it comes on top of her open hours and that
   * it is for this person only. How a time is added is said under the calendar, while none is added (`noExtra`).
   */
  keyOpen: "My open hours",
  keyExtra: "Extra time for {name}",
  /** In the place of the lines, while nothing is added: how a time is added, with a mouse and with a finger. */
  noExtra: "Drag on the calendar to add extra time.",
  noExtraTouch: "Tap the calendar to add extra time.",
  send: "Send to {name}",
  /** Said to the host before she sends. `hours`: how long the person has to choose. */
  // Short (21 December 2026), with both things that follow at once: the request ends, and their choice books the call.
  hint: "This ends their request. They have {hours, plural, one {# hour} other {# hours}} to choose a time; it is then booked without asking you again.",
  sent: "Sent. Their request for the old time has ended, and they were told which times they can choose from.",

  // --- The page of one proposal: one line (the founder, 15 December 2026: "this text … is way too long. Instead,
  // maybe just 'Maya proposes another time for your 30 minutes call:' then the calendar"), and the calendar right under it
  /** The page's name on the browser's tab. */
  pageTitle: "Proposed times",
  chooseTitle: "{host} proposes another time for your {minutes, plural, one {#-minute} other {#-minute}} call:",
  /** Until when the person can answer. */
  chooseUntil: "Choose by <when></when>.",
  chooseSend: "Choose this time",
  noStarts: "None of the proposed times is free any more. You can ask {host} for another time on their page.",
  /** She cannot be booked at all right now (her page is closed, hidden or paused): no invitation to ask her again. */
  notTaking: "{host} is not taking calls right now.",
  none: "None of these work",
  noneDone: "Answered: none of the times work. Nothing was booked.",
  hostPage: "{host}'s page",
  /** After a time was chosen: the call's time, and after the sentence a link to the call (`seeCall`). */
  chose: "You booked <when></when>.",
  seeCall: "See my call",
  /** How a proposal that can no longer be answered reads, for the one who would have chosen. */
  over: {
    chosen: "A time was chosen, and the call is booked.",
    none: "You said none of these times work. Nothing was booked.",
    taken_back: "{other} took back the proposed times. Nothing was booked.",
    ran_out: "The time to choose has passed. Nothing was booked.",
  },
  /** The same proposal, for the one who sent it. */
  sentTitle: "Times I proposed to {other}",
  sentOpen: "{other} can choose a time until <when></when>.",
  sentOver: {
    chosen: "{other} chose a time, and the call is booked.",
    none: "{other} answered that none of the times work. Nothing was booked.",
    taken_back: "You took this proposal back. Nothing was booked.",
    ran_out: "{other} did not choose in time. Nothing was booked.",
  },
  /** On the host's requests page: the proposals she sent that still wait for the person's choice. */
  listTitle: "Times I proposed",
  /** One of them. Also under the title of the page on which a booked call's person proposes: until when the other one can choose. */
  listLine: "{name} can choose until <when></when>.",
  takeBack: "Take back",
  takenBackDone: "Taken back. Nothing was booked.",
} as const;

/**
 * The same for a call that is already booked (plans/131-propose-all-free-times.md, part 2; the area "move-call"):
 * either of its two people proposes, the other one chooses, and the call moves. Until then the call stays as it is,
 * and every sentence that ends without a move says so.
 *
 * Sentences only, as above. What the one who chooses agrees to by pressing the button under a time is not here: it
 * is an area of its own (`MOVE_TERMS_WORDS`).
 */
export const MOVE_CALL_WORDS = {
  // --- On the call's page
  button: "Propose another time",
  mine: "You proposed other times. {other} can choose until <when></when>.",
  mineSee: "See it",
  theirs: "{other} proposes another time for this call.",
  theirsChoose: "Choose a time",
  /** In the apps, on the request its host answered with other times (part 3): the way to the times. */
  theirsRequest: "{host} proposes another time.",

  // --- The page on which a person proposes
  title: "Propose another time for my call with {other}",
  /** The call's time as it is now. (Until when the other one can choose: `PROPOSAL_PAGE_WORDS.listLine`.) */
  nowAt: "The call is now at <when></when>.",
  back: "Back to the call",
  /** The customer's form: what is green, and how to mark. A host's form says what part 1's says. */
  /** Not on show since 21 December 2026, as the host's (`PROPOSAL_PAGE_WORDS.included`): read aloud, shown without script, and sent to older phone apps. */
  included: "Green is when {host} is usually open. Times are in your time zone, {zone}.",
  /** Only for phone apps installed before 21 December 2026. */
  howTouch: "Tap the calendar to mark an hour you are free.",
  keyOpen: "{host}'s open hours",
  keyExtra: "When I am free",
  noExtra: "Drag on the calendar to mark when you are free.",
  noExtraTouch: "Tap the calendar to mark when you are free.",
  typedWrong: "Choose a day the call can still be moved to, and a start and an end at least {minutes, plural, one {# minute} other {# minutes}} apart.",
  // Only the deadline stands over the form (21 December 2026): that the call stays as it is stands once, under the button.
  hintHost: "The call stays as it is until {name} chooses a time.",
  hintCustomer: "The call stays as it is until {host} chooses one of your times.",
  sent: "Sent. The call stays as it is until {name} chooses a time.",

  // --- The one who chooses
  /** Above the times, for the one who chooses: the call's time as it is now, and the second sentence after it. */
  chooserNow: "Your call is now at <when></when>.",
  chooserStays: "It stays there unless you choose another time.",
  noStarts: "None of the proposed times is free any more.",
  /** After a time was chosen: the new time, and after the sentence a link to the call. */
  chose: "The call moved to <when></when>.",
  over: {
    chosen: "A time was chosen, and the call moved.",
    none: "You said none of these times work. Your call stays as it is.",
    taken_back: "{other} took back the proposed times. Your call stays as it is.",
    ran_out: "The time to choose has passed. Your call stays as it is.",
    /** Newer times were sent, or the call moved by another proposal: for the one who would have chosen and the one who sent it alike. */
    replaced: "These times can no longer be chosen.",
  },
  sentOver: {
    chosen: "{other} chose a time, and the call moved.",
    none: "{other} answered that none of the times work. Your call stays as it is.",
    taken_back: "You took this proposal back. Your call stays as it is.",
    ran_out: "{other} did not choose in time. Your call stays as it is.",
  },
  noneDone: "Answered: none of the times work. Your call stays as it is.",
  takenBackDone: "Taken back. Your call stays as it is.",
} as const;

/**
 * What the one who chooses AGREES to by pressing "Choose this time" under a time for a booked call
 * (plans/171, part 3, piece 3p; the area "move-terms"): the call moves to that time, and its price, its card and its
 * cancelling rule go with it. No card step and no other words stand between the press and the move.
 *
 * **An area of its own, holding only these**, so that a round of translating can leave it out until the lawyer has
 * read it (docs/for-the-lawyer.md, section 116), as the card wording of a request is (`card-terms`). No version is
 * recorded with the press: the call keeps the wording it was booked under.
 *
 * (A time chosen out of a proposal that answered a REQUEST is asked for in the request box, whose wording is the
 * area "card-terms".)
 */
export const MOVE_TERMS_WORDS = {
  /** Under the chosen time: the new time. */
  moves: "The call moves to <when></when>.",
  same: "Everything else stays the same.",
} as const;

/**
 * Everything these screens say, as one reader gets it: the areas of this piece in the reader's language, and the few
 * words that stand in another area. `proposalSaid` (./proposal-said.ts) makes it on the server; a test makes one
 * from a made-up translation.
 */
export type ProposalSaid = {
  language: Language;
  proposal: typeof PROPOSAL_PAGE_WORDS;
  move: typeof MOVE_CALL_WORDS;
  terms: typeof MOVE_TERMS_WORDS;
  refusals: ProposalRefusals;
  form: ProposeFormWords;
  /** "Close", "Remove" and "Open", each from the area that first wrote it. */
  close: string;
  remove: string;
  open: string;
  time: Pick<TimeWords, "midnight">;
  zones: typeof ZONE_WORDS;
  /** A step that failed for a reason nobody can name: the request's own sentence for it (the area "request-refusals"). */
  wentWrong: string;
};

/** The same in English: for the screens of other pieces that are not moved yet, and for `PROPOSAL_WORDS` and `MOVE_WORDS` below. */
export const ENGLISH_PROPOSAL: ProposalSaid = {
  language: ENGLISH,
  proposal: PROPOSAL_PAGE_WORDS,
  move: MOVE_CALL_WORDS,
  terms: MOVE_TERMS_WORDS,
  refusals: PROPOSAL_REFUSALS,
  form: PROPOSE_FORM_WORDS,
  close: HOME_CALENDAR_WORDS.close,
  remove: CARDS_WORDS.remove,
  open: HOME_WORDS.open,
  time: TIME_WORDS,
  zones: ZONE_WORDS,
  wentWrong: REQUEST_REFUSALS.wentWrong,
};

/**
 * The messages about a kept time, proposed times and a moved call, in English (the areas "times-email" and
 * "times-email-terms", ./times-email-words.ts, with the sentences that stand in another area): what the old names
 * below and in ./kept-words.ts are built on. The server writes a message from the RECEIVER's words (./times-email.ts).
 */
export const ENGLISH_TIMES_EMAIL: TimesEmailSet = { language: ENGLISH, words: TIMES_EMAIL, terms: TIMES_EMAIL_TERMS, hostPage: HOST_WORDS, lengths: LENGTH_WORDS, moveTerms: MOVE_TERMS_WORDS };
/** The same, as the functions that fill a sentence: a moment is handed in as it is written. */
export const ENGLISH_TIMES_MESSAGES = timesEmailIn(ENGLISH_TIMES_EMAIL);

/**
 * What stands before and after the moment of a sentence with "<when></when>", with the sentence's blanks filled:
 * the phone apps are sent the two and write the moment between them, on the phone's own clock. Cut first and filled
 * after, so that a name that holds a mark stays the letters it is.
 */
export function aroundMoment(sentence: string, values: Values, language: string): { before: string; after: string } {
  const cut = aroundWhen(sentence);
  return { before: say(cut.before, values, language), after: say(cut.after, values, language) };
}

/**
 * A time zone as a sentence of these forms names it. English reads the zone's own key with spaces ("America/Los
 * Angeles"), as it always did here; a reader of another language gets the zone's plain name in that language
 * ("Pacific Time (Los Angeles)"; plans/171, part 3, piece 3a: a key is what is saved, not what is said).
 */
export function zoneInSentence(said: Pick<ProposalSaid, "language" | "zones">, zone: string): string {
  return said.language === ENGLISH ? zone.replace(/_/g, " ") : zoneSaid(said.zones, zone);
}

/** Which form it is: a host's on a waiting request, or one of the two for a booked call that would move. */
export type ProposeFormKind = "request" | "call-host" | "call-customer";

/** The sentences of one form of "Propose another time", filled in: what the website's form and the apps' form both draw. */
export type ProposeFormSaid = {
  /** The clock the calendar runs on, by its plain name ("Pacific Time (Los Angeles)"). */
  zone: string;
  included: string;
  /** Only for phone apps installed before 21 December 2026. */
  how: string;
  keyOpen: string;
  keyExtra: string;
  /** How a time is added, with a mouse and with a finger. */
  noExtra: string;
  noExtraTouch: string;
  remove: string;
  hint: string;
  /** A marked time that is too short for the call, or outside what can be chosen. */
  tooShort: string;
  send: string;
};

/**
 * `name`: the other person, as the one who fills the form knows them (the customer for a host, the host for a
 * customer). `zone`: the clock the form's calendar runs on. `minutes`: how long the call is.
 */
export function formSaid(said: ProposalSaid, kind: ProposeFormKind, facts: { name: string; zone: string; minutes: number }): ProposeFormSaid {
  const { proposal: P, move: M, language } = said;
  const { name, minutes } = facts;
  // The zone stands INSIDE the sentence: while that sentence waits in English, the zone is written the English way.
  const zoneIn = (sentence: string, english: string) => zoneInSentence({ language: sentenceLanguage(sentence, english, language), zones: said.zones }, facts.zone);
  const customer = kind === "call-customer";
  return {
    zone: zoneName(said.zones, facts.zone, facts.zone),
    included: customer ? say(M.included, { host: name, zone: zoneIn(M.included, MOVE_CALL_WORDS.included) }, language) : say(P.included, { zone: zoneIn(P.included, PROPOSAL_PAGE_WORDS.included) }, language),
    how: customer ? M.howTouch : P.howTouch,
    keyOpen: customer ? say(M.keyOpen, { host: name }, language) : P.keyOpen,
    keyExtra: customer ? M.keyExtra : say(P.keyExtra, { name }, language),
    noExtra: customer ? M.noExtra : P.noExtra,
    noExtraTouch: customer ? M.noExtraTouch : P.noExtraTouch,
    remove: said.remove,
    hint: kind === "request" ? say(P.hint, { hours: PROPOSAL.answerHours }, language) : customer ? say(M.hintCustomer, { host: name }, language) : say(M.hintHost, { name }, language),
    tooShort: kind === "request" ? say(P.typedWrong, { minutes }, language) : say(M.typedWrong, { minutes }, language),
    send: say(P.send, { name }, language),
  };
}

/** What a proposal is about: a request that was answered with other times, or a booked call that would move. */
type About = "request" | "call";
type Over = "chosen" | "none" | "taken_back" | "ran_out" | "replaced";

/** How a proposal that can no longer be answered reads, for the one who would have chosen. `other`: the one who sent it. */
export function overSaid(said: ProposalSaid, about: About, state: Over, other: string): string {
  if (state === "replaced") return said.move.over.replaced;
  const over = about === "call" ? said.move.over : said.proposal.over;
  return state === "taken_back" ? say(over.taken_back, { other }, said.language) : over[state];
}

/** The same proposal, for the one who sent it. `other`: the one who would have chosen. */
export function sentOverSaid(said: ProposalSaid, about: About, state: Over, other: string): string {
  if (state === "replaced") return said.move.over.replaced;
  const over = about === "call" ? said.move.sentOver : said.proposal.sentOver;
  return state === "taken_back" ? over.taken_back : say(over[state], { other }, said.language);
}

/** What the one who ended a proposal reads afterwards: "None of these work" or "Take back". A booked call stays as it is, and the sentence says so. */
export function endedSaid(said: ProposalSaid, about: About, how: "none" | "taken_back"): string {
  const words = about === "call" ? said.move : said.proposal;
  return how === "none" ? words.noneDone : words.takenBackDone;
}

const P = PROPOSAL_PAGE_WORDS;
const M = MOVE_CALL_WORDS;
const R = PROPOSAL_REFUSALS;
const E = ENGLISH_TIMES_MESSAGES;
const english = <T extends string>(sentence: T, values: BlanksOf<T>): string => say(sentence, values, ENGLISH);
/** What English writes before the moment of such a sentence: the form the screens of other pieces still glue a time onto. */
const untilMoment = (sentence: string, values: Values = {}): string => aroundMoment(sentence, values, ENGLISH).before;

/**
 * The same words in English, in the form they had before these screens could be said in a language: a function
 * that fills one. For the screens of other pieces that are not moved yet (her list of requests and its form: piece
 * 3o; a call's page and a request's steps: piece 3k) and for the check scripts. A moved screen reads
 * `proposalSaid(language)`, and a message is written from the receiver's words (./times-email.ts). Never listed as
 * an area: it holds functions.
 */
export const PROPOSAL_WORDS = {
  // --- The host's form on a waiting request
  boxTitle: (name: string) => english(P.boxTitle, { name }),
  boxClose: ENGLISH_PROPOSAL.close,
  included: (zone: string) => english(P.included, { zone }),
  howTouch: P.howTouch,
  typedLegend: P.typedLegend,
  typedDay: P.typedDay,
  typedFrom: P.typedFrom,
  typedTo: P.typedTo,
  typedAdd: P.typedAdd,
  typedWrong: (minutes: number) => english(P.typedWrong, { minutes }),
  keyOpen: P.keyOpen,
  keyExtra: (name: string) => english(P.keyExtra, { name }),
  extraLine: (day: string, from: string, to: string) => english(PROPOSE_FORM_WORDS.extraLine, { day, from, to }),
  remove: ENGLISH_PROPOSAL.remove,
  noExtra: P.noExtra,
  noExtraTouch: P.noExtraTouch,
  send: (name: string) => english(P.send, { name }),
  hint: english(P.hint, { hours: PROPOSAL.answerHours }),
  sent: P.sent,
  tooManyStretches: english(R.tooManyStretches, { most: PROPOSAL.stretchesAtMost }),
  nothingToChoose: R.nothingToChoose,

  // --- The message to the person: one line and the day to choose by. The calendar is behind the message's link.
  // `until` is in the person's own time zone. (The areas "times-email" and "times-email-terms", in English.)
  sentSubject: (hostName: string, minutes: number) => E.sentSubject(hostName, minutes),
  sentText: (until: string) => E.chooseBy(until),

  // --- The page of one proposal
  chooseTitle: (hostName: string, minutes: number) => english(P.chooseTitle, { host: hostName, minutes }),
  chooseUntil: untilMoment(P.chooseUntil),
  chooseSend: P.chooseSend,
  noStarts: (hostName: string) => english(P.noStarts, { host: hostName }),
  notTaking: (hostName: string) => english(P.notTaking, { host: hostName }),
  none: P.none,
  noneDone: P.noneDone,
  hostPage: (hostName: string) => english(P.hostPage, { host: hostName }),
  chose: untilMoment(P.chose),
  seeCall: P.seeCall,
  over: {
    chosen: P.over.chosen,
    none: P.over.none,
    taken_back: (other: string) => english(P.over.taken_back, { other }),
    ran_out: P.over.ran_out,
  },
  sentTitle: (other: string) => english(P.sentTitle, { other }),
  sentOpen: (other: string) => untilMoment(P.sentOpen, { other }),
  sentOver: {
    chosen: (other: string) => english(P.sentOver.chosen, { other }),
    none: (other: string) => english(P.sentOver.none, { other }),
    taken_back: P.sentOver.taken_back,
    ran_out: (other: string) => english(P.sentOver.ran_out, { other }),
  },
  listTitle: P.listTitle,
  listLine: (name: string) => untilMoment(P.listLine, { name }),
  listOpen: ENGLISH_PROPOSAL.open,
  takeBack: P.takeBack,
  takenBackDone: P.takenBackDone,
  notOpen: R.notOpen,

  // --- The messages after an answer without a time (the area "times-email", in English)
  noneSubject: E.noneSubject,
  noneText: E.noneText,
  takenBackSubject: E.takenBackSubject,
  takenBackText: E.takenBackText,
} as const;

/** The same for a call that is already booked: `MOVE_CALL_WORDS`, `MOVE_TERMS_WORDS` and the refusals, in English, in their old form. */
export const MOVE_WORDS = {
  // --- On the call's page
  button: M.button,
  mine: (other: string) => untilMoment(M.mine, { other }),
  mineSee: M.mineSee,
  theirs: (other: string) => english(M.theirs, { other }),
  theirsChoose: M.theirsChoose,
  theirsRequest: (hostName: string) => english(M.theirsRequest, { host: hostName }),

  // --- The page on which a person proposes
  title: (other: string) => english(M.title, { other }),
  nowAt: untilMoment(M.nowAt),
  staysUntil: (other: string) => untilMoment(P.listLine, { name: other }),
  back: M.back,
  included: (hostName: string, zone: string) => english(M.included, { host: hostName, zone }),
  howTouch: M.howTouch,
  keyOpen: (hostName: string) => english(M.keyOpen, { host: hostName }),
  keyExtra: M.keyExtra,
  noExtra: M.noExtra,
  noExtraTouch: M.noExtraTouch,
  typedWrong: (minutes: number) => english(M.typedWrong, { minutes }),
  hintHost: (name: string) => english(M.hintHost, { name }),
  hintCustomer: (hostName: string) => english(M.hintCustomer, { host: hostName }),
  sent: (name: string) => english(M.sent, { name }),
  needOne: (minutes: number) => english(R.needOne, { minutes }),
  nothingToChoose: (hostName: string) => english(R.hostTaken, { host: hostName }),
  zoneChanged: R.zoneChanged,
  notSent: R.notSent,

  // --- Refusals, for the one who proposes and the one who chooses
  notMovable: R.notMovable,
  tooLate: english(R.tooLate, { hours: PROPOSAL.lastBeforeCallHours }),
  startGone: R.startGone,
  moneyBusy: R.moneyBusy,
  cardFirstMine: R.cardFirstMine,
  cardFirstTheirs: R.cardFirstTheirs,
  tooFarForCard: R.tooFarForCard,

  // --- The one who chooses
  chooserNow: untilMoment(M.chooserNow),
  chooserStays: M.chooserStays,
  boxLine: untilMoment(MOVE_TERMS_WORDS.moves),
  boxSame: MOVE_TERMS_WORDS.same,
  noStarts: M.noStarts,
  chose: untilMoment(M.chose),
  seeCall: P.seeCall,
  over: {
    chosen: M.over.chosen,
    none: M.over.none,
    taken_back: (other: string) => english(M.over.taken_back, { other }),
    ran_out: M.over.ran_out,
    replaced: M.over.replaced,
  },
  sentOver: {
    chosen: (other: string) => english(M.sentOver.chosen, { other }),
    none: (other: string) => english(M.sentOver.none, { other }),
    taken_back: M.sentOver.taken_back,
    ran_out: (other: string) => english(M.sentOver.ran_out, { other }),
    replaced: () => M.over.replaced,
  },
  noneDone: M.noneDone,
  takenBackDone: M.takenBackDone,

  // --- The messages (the areas "times-email" and "times-email-terms", in English). Every moment is written in the reader's own time zone.
  sentText: (until: string, now: string) => E.chooseByCall(until, now),
  movedSubject: (other: string, when: string) => E.movedSubject(other, when),
  /** `heldAmount`: for the customer, when the card hold of the old time is let go. */
  movedText: (was: string, heldAmount: string | null) => E.movedText(was, heldAmount),
  noneText: E.noneCallText,
  takenBackText: E.takenBackCallText,
  ranOutSubject: E.ranOutSubject,
  ranOutText: (other: string, when: string) => E.ranOutText(other, when),
} as const;

/**
 * The invitation (plans/155-away-pause-invitation-and-note.md, part 2): a host offers her free times to a person
 * whose request to her ended without a call. Its sentences are the area "invite" (src/lib/home/invite-words.ts;
 * plans/171, part 3, piece 3o), which every moved screen reads in the reader's language, and what inviting is
 * refused with is the area "invite-refusals" (./invite-refusals.ts).
 *
 * Here: the same in English, in the form they had before, for the check scripts. The message's one line is the
 * area "times-email" (./times-email-words.ts), written in the receiver's language. Never listed as an area: it
 * holds functions.
 */
export const INVITE_WORDS = {
  /** On the host's requests page, over the people she can invite. */
  listTitle: INVITE_PAGE_WORDS.listTitle,
  button: INVITE_PAGE_WORDS.button,
  /** Under "Send to …". */
  hint: say(INVITE_PAGE_WORDS.hint, { hours: PROPOSAL.answerHours }, ENGLISH),
  sent: INVITE_PAGE_WORDS.sent,
  notInvitable: INVITE_REFUSALS.notInvitable,
  tooMany: say(INVITE_REFUSALS.tooMany, { most: INVITE.openAtMost }, ENGLISH),
  // --- To the person: the message's one line, the page's title, and the row on the home page
  sentSubject: E.inviteSubject,
  chooseTitle: (hostName: string, minutes: number) => say(INVITE_PAGE_WORDS.chooseTitle, { host: hostName, minutes }, ENGLISH),
  homeLine: INVITE_PAGE_WORDS.homeLine,
  homeButton: MOVE_CALL_WORDS.theirsChoose,
} as const;
