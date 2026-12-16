/**
 * A host's calendar, in words: the sentences of the website's calendar page, of its step for a cut
 * in hours, and of what its forms answer, which the phone app says too
 * (plans/45-phone-apps/15-a-hosts-hours.md). The forms' answers are read from here by the website;
 * the pages' own sentences stay written in the pages, and a test looks for each of these in their
 * source, so that the two cannot drift apart unnoticed.
 */
import { timeWords } from "@/lib/membership/rules";
import { noticeWords } from "./rules";

export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

/** 1110 → "18:30"; 1440 → "24:00". */
export function clockText(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/**
 * A time of day as every other time on Connect is written (plans/61-walk-findings.md): 1110 → "6:30 PM",
 * 0 → "12:00 AM", and the end of a day, 1440 → "midnight". (The forms themselves still take "18:30".)
 */
export function clockWords(minutes: number): string {
  if (minutes === 1440) return "midnight";
  const hour = Math.floor(minutes / 60);
  return `${hour % 12 === 0 ? 12 : hour % 12}:${String(minutes % 60).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
}

/** The same for a time as a form sends it ("18:30"). As the end of a stretch, "00:00" is midnight. */
export function typedClockWords(typed: string, end = false): string {
  const [hour, minute] = typed.split(":").map(Number);
  const minutes = hour * 60 + minute;
  if (!Number.isInteger(minutes) || minutes < 0 || minutes > 1440) return typed;
  return clockWords(end && minutes === 0 ? 1440 : minutes);
}

/**
 * The note under "Call lengths you offer". `fixedCents` is the fixed amount in Stripe's part of the fee for a host's
 * country, in US cents (plans/78, piece 2a): 30 for the 33 countries of plan 27, another amount for the six, and none
 * in Japan, where the two sentences about it are left out.
 */
export function lengthsHintFor(fixedCents: number): string {
  const lengths = "A customer picks any length between the two, in steps of 5 minutes. The price of a call follows its length: a 5-minute call costs a third of your 15-minute price.";
  if (fixedCents <= 0) return lengths;
  return `${lengths} Stripe's part of the fee includes ${fixedCents} cents for each paid call, whatever its length, so on a short call at a low price it takes a larger part. The same ${fixedCents} cents is taken again each time paid time is added during a call.`;
}

export const CALENDAR_WORDS = {
  /**
   * The page of her hours: "Available hours" since the founder renamed it (7 December 2026, plans/94); before that "Hours and
   * time off". "Your calendar" names one thing only: the calendar of calls on the home page (plans/75-easier-to-use.md, choice S).
   * (The page's opening sentence went with the old name: the phone app is sent an empty `intro`.)
   */
  title: "Available hours",
  hoursTitle: "Your weekly hours",
  noHours: "You have no hours yet, so nobody can book you.",
  membersOnly: "Members only",
  remove: "Remove",
  change: "Change these hours",
  day: "Day",
  from: "From",
  to: "To",
  save: "Save",
  addHours: "Add hours",
  midnight: 'To end at midnight, enter 00:00 as the "to" time.',
  membersHint:
    'Hours marked "Members only" can be booked by your members with their membership time, and by nobody else. They count toward the room you have for members like any other hours.',
  ownTitle: "Taken by your own bookings",
  ownIntro: "Calls you booked with other hosts, and requests of yours that wait for an answer. Nobody can book you at these times, or in your break after them.",
  offTitle: "Time off",
  offIntro: "A holiday or an afternoon when you cannot take calls, whatever your hours say.",
  addOff: "Add time off",
  choicesTitle: "Your choices",
  zoneLabel: "Calendar time zone",
  zoneHint: "Changing this moves your future open times. Calls already booked do not move.",
  lengthsLabel: "Call lengths you offer",
  shortest: "Shortest call",
  longest: "Longest call",
  lengthsHint: lengthsHintFor(30),
  noticeLabel: "Shortest notice",
  noticeHint: "How close to its start a time can still be asked for. You answer a request within 24 hours, and no later than 5 minutes before the start.",
  horizonLabel: "How far ahead you can be booked",
  breakLabel: "Break after each call",
  breakHint: "With a short break, your next customer may already be waiting in their room while you finish. Their waiting is never counted.",

  // What the forms answer.
  choicesSaved: "Your calendar settings were saved. They apply to requests made from now on.",
  lengthsWrong: "Choose your shortest and your longest call from the lists. The shortest cannot be longer than the longest.",
  hoursAdded: "Those hours were added.",
  hoursAddedMembers: "Those hours were added, for your members only.",
  hoursRemoved: "Those hours were removed. Calls already booked in them still happen.",
  hoursChanged: "Those hours were changed. Calls already booked in the old hours still happen.",
  hoursGone: 'Those hours could not be changed. Please look at "Available hours" again.',
  // A whole set saved in one step, with dates that have their own hours (plans/94).
  hoursSaved: "Your hours are saved. Calls already booked still happen.",
  dayPast: "That date has passed, so its hours cannot be changed. Nothing was saved.",
  dayTooFar: "A date can be given its own hours up to a year ahead. Nothing was saved.",
  membersNotYetAdd: "Hours for members only can be added once you can offer a membership. Nothing was added.",
  membersNotYetKeep: "Hours for members only can be kept once you can offer a membership. Nothing was changed.",
  offAdded: "Your time off was added. Calls already booked in it still happen; cancel them yourself if you need to.",
  offRemoved: "That time off was removed.",
  cutSaved: "Your hours were changed, and your members were told what you chose for them. Months that have started go on as they are.",
  wentWrong: "Something went wrong. Please reload the page to see what was saved, and try again.",

  // Said by the phone app only.
  paused: "Your account is paused, so your calendar cannot be changed at the moment.",
  wentWrongApp: "Something went wrong. Look at what the screen shows now, and try again.",
  /** A change of hours that would do something to members or invitations, while memberships are not fully on for the apps (decision 5). */
  touchesMembers: "This change affects your members; it cannot be made here right now.",
  needsAll: "Please fill in every field.",
  /** A change that was worked out as touching nobody, and would touch someone after all once the calendar is held. */
  changedMeanwhile: "Something about your members changed in the meantime. Nothing was saved. Please try again.",
} as const;

/** Hours added: for one day the plain sentence, for several (plans/75-easier-to-use.md, Part 5a) the days by name. */
export function hoursAddedOn(weekdays: readonly number[], membersOnly: boolean): string {
  if (weekdays.length < 2) return membersOnly ? CALENDAR_WORDS.hoursAddedMembers : CALENDAR_WORDS.hoursAdded;
  const names = weekdays.map((weekday) => DAYS[weekday - 1]);
  return `Those hours were added on ${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}${membersOnly ? ", for your members only" : ""}.`;
}
/** Hours that overlap hours she already has. The day is named: with several days ticked, she must know which one. */
export const hoursOverlap = (weekday: number) => `Those hours overlap hours you already have on ${DAYS[weekday - 1]}. Nothing was saved.`;
/** A day that already has six separate stretches. Named for the same reason. */
/** "2026-12-21" → "Monday, December 21". */
export const dayWords = (day: string) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric" }).format(new Date(`${day}T12:00:00Z`));
/** The same two refusals for a date with its own hours (plans/94). */
export const dayOverlap = (day: string) => `Two of the hours on ${dayWords(day)} overlap. Nothing was saved.`;
export const dayTooMany = (day: string) => `That is a lot of separate hours for ${dayWords(day)}. Remove some first. Nothing was saved.`;
export const hoursTooMany = (weekday: number) => `That is a lot of separate hours for ${DAYS[weekday - 1]}. Remove some first. Nothing was saved.`;

export const zoneWords = (timeZone: string) => `Times are in your calendar's time zone (${timeZone.replace(/_/g, " ")}). They stay the same for you when the clocks change.`;
export const hoursLine = (hours: { weekday: number; startMinute: number; endMinute: number }) => `${DAYS[hours.weekday - 1]}, ${clockWords(hours.startMinute)} to ${clockWords(hours.endMinute)}`;
/** One choice of "Shortest notice", from its minutes: "10 minutes", "1 hour", "1 day" (plans/101-booking-on-short-notice.md). */
export const noticeChoice = (minutes: number) => noticeWords(minutes);
export const horizonChoice = (weeks: number) => `${weeks} weeks`;
export const breakChoice = (minutes: number) => `${minutes} minutes`;
/** One of her own bookings that takes her time. The three moments are already written out in her calendar's zone. */
export const ownLine = (own: { from: string; to: string; hostName: string; waiting: boolean; freeAgain: string }) =>
  `${own.from} to ${own.to}: ${own.waiting ? `your request to ${own.hostName}, waiting for an answer` : `your call with ${own.hostName}`}. You can be booked again from ${own.freeAgain}.`;

const people = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The step for a cut in hours: what happens to her members. */
export const CUT_WORDS = {
  title: "Fewer hours: what happens to your members",
  heading: "Choose for each member",
  allFit: "Everyone still fits. You can keep them all.",
  notAllFit:
    'To start with, your newest members are set to "pause" until the others fit. Change it as you like. The change is saved only when the members you keep, with the smaller times you offer, fit in the new hours.',
  noMembers: "No member would get a next month, so there is nothing to choose.",
  keep: "Keep",
  less: "Offer less time:",
  lessTail: "a month, at their price",
  pauseNow: "Pause now",
  pauseLater: "Pause after this month",
  openPayment: "Their payment for the next month is still open. Pausing them cancels that payment and pauses them at once.",
  after: [
    "A member you pause is told by email, keeps the month they paid for, and is paused when it ends. (One whose payment is still open has no month to keep: they are paused at once.) They can resume as soon as there is room.",
    'A member you offer less time gets an email with two buttons, to accept or to say "No thanks". With "No thanks", or no answer before their month ends, they are paused when it ends. A "No thanks" cannot be undone by you.',
    "You can undo a pause you chose, or take an unanswered offer back, in your member list for as long as that member's month runs, if there is room.",
  ],
  save: "Save the new hours and these choices",
  cancel: "Do not change anything",
  notShorter: 'This change does not make your week shorter, so there is nothing to choose for your members. Nothing was changed. You can make it on "Available hours".',
} as const;

export const cutChange = (removed: { weekday: number; startMinute: number; endMinute: number }, add: { weekday: number; from: string; to: string; membersOnly?: boolean } | undefined) =>
  `The change: ${hoursLine(removed)}${add ? ` becomes ${DAYS[add.weekday - 1] ?? "?"}, ${typedClockWords(add.from)} to ${typedClockWords(add.to, true)}${add.membersOnly ? " (members only)" : ""}.` : " is removed."}`;
/** The same line for a whole set saved in one step (plans/94): each stretch of her usual week that goes, and each that comes. A stretch she changed is one of each. */
export const cutSetChange = (removed: Array<{ weekday: number; startMinute: number; endMinute: number }>, added: Array<{ weekday: number; startMinute: number; endMinute: number }>) =>
  `The change to your usual week: ${[...removed.map((hours) => `${hoursLine(hours)} is removed`), ...added.map((hours) => `${hoursLine(hours)} is added`)].join("; ")}.`;
export const cutNeeded = (needed: number, hoursAfter: number) => `Your members need ${timeWords(needed)} a month from their next payment on. With these hours you offer ${timeWords(hoursAfter)}.`;
export const cutOwed = (owed: number) =>
  `This month you still owe ${timeWords(owed)}. Months that have already started go on whatever you choose here, so for a while you may owe more than your new hours hold. Nobody loses anything in the middle of a month they paid for.`;
export const cutInvitations = (count: number, names: string) =>
  `${people(count, "open invitation no longer fits and is", "open invitations no longer fit and are")} taken back${names ? `: ${names}` : ""}. They are told. Invitations give way before members.`;
/** Offers of more time that no longer fit (plans/133). Nothing else about those members changes. */
export const cutMoreOffers = (count: number, names: string) => `${people(count, "offer of more time no longer fits and is", "offers of more time no longer fit and are")} taken back${names ? `: ${names}` : ""}. They are told, and keep the time they have.`;
export const cutLeaving = (count: number) => `${people(count, "member whose renewal is already stopped is", "members whose renewal is already stopped are")} leaving anyway and need no choice.`;
export const cutMember = (name: string, minutes: number) => `${name}: ${timeWords(minutes)} a month`;
export const cutOpenOffer = (minutes: number) => `Has an open offer of ${timeWords(minutes)} a month from an earlier cut. "Keep" leaves them with that offer; "pause" takes it back.`;
