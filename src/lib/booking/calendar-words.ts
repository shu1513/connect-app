/**
 * A host's calendar, in words: the sentences of its step for a cut in hours, which the phone app says too
 * (plans/45-phone-apps/15-a-hosts-hours.md), and the English writers of an hour and a day that those sentences
 * still use.
 *
 * The sentences of the page "Available hours" itself, of what its forms answer and of what a save is refused with
 * moved into three areas (plans/171, part 3, piece 3l): "hours" (src/lib/home/hours-words.ts), "hours-terms" and
 * "hours-refusals" (./hours-terms.ts, ./hours-refusals.ts). `CALENDAR_WORDS` below is only their English, under the
 * names they had here.
 */
import { plainDaySaid } from "@/lib/home/day-names";
import { HOURS_WORDS, zoneLineSaid } from "@/lib/home/hours-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { say } from "@/lib/home/say";
import { ZONE_WORDS } from "@/lib/home/zone-list";
import { CUT_ENGLISH, cutChangeSaid, cutInvitationsSaid, cutLeavingSaid, cutMemberSaid, cutMoreOffersSaid, cutNeededSaid, cutOpenOfferSaid, cutOwedSaid, cutSetChangeSaid, FEWER_HOURS_REFUSALS, FEWER_HOURS_TERMS, FEWER_HOURS_WORDS, lessHalves } from "./fewer-hours-words";
import { HOURS_REFUSALS } from "./hours-refusals";
import { HOURS_TERMS } from "./hours-terms";
import { LENGTHS_MOST, MAX_LENGTH_MINUTES, MIN_LENGTH_MINUTES } from "./rules";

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
 * The English of the areas "hours", "hours-terms" and "hours-refusals" under the names these sentences had while
 * they were written here (plans/171, part 3, piece 3l). No page, no step and no door reads it any more: they ask
 * `words(language, …)` for the reader's language. It stays for the check scripts (scripts/app-calendar-check.ts,
 * booking-check.ts, hosting-browser-check.ts, hours-set-check.ts), which hold what an English reader is answered
 * against these names, and for the unit test beside this file. A sentence with a blank is filled as it always read.
 */
export const CALENDAR_WORDS = {
  title: HOURS_WORDS.title,
  hoursTitle: HOURS_WORDS.hoursTitle,
  noHours: HOURS_WORDS.noHours,
  membersOnly: HOURS_WORDS.membersOnly,
  remove: HOURS_WORDS.remove,
  change: HOURS_WORDS.change,
  day: HOURS_WORDS.day,
  from: HOURS_WORDS.from,
  to: HOURS_WORDS.to,
  save: HOURS_WORDS.save,
  addHours: HOURS_WORDS.addHours,
  midnight: HOURS_WORDS.midnight,
  membersHint: HOURS_TERMS.membersHint,
  ownTitle: HOURS_WORDS.ownTitle,
  offTitle: HOURS_WORDS.offTitle,
  addOff: HOURS_WORDS.addOff,
  choicesTitle: HOURS_WORDS.choicesTitle,
  zoneLabel: HOURS_WORDS.zoneLabel,
  lengthsLabel: HOURS_WORDS.lengthsLabel,
  lengthsMinutes: HOURS_WORDS.lengthsMinutes,
  lengthsPrice: HOURS_WORDS.lengthsPrice,
  addLength: HOURS_WORDS.addLength,
  removeLength: HOURS_WORDS.removeLength,
  shortest: HOURS_WORDS.shortest,
  longest: HOURS_WORDS.longest,
  noticeLabel: HOURS_WORDS.noticeLabel,
  horizonLabel: HOURS_WORDS.horizonLabel,
  breakLabel: HOURS_WORDS.breakLabel,

  // What the forms answer.
  choicesSaved: HOURS_TERMS.choicesSaved,
  lengthsNone: HOURS_REFUSALS.lengthsNone,
  lengthsWrong: say(HOURS_REFUSALS.lengthsWrong, { min: MIN_LENGTH_MINUTES, max: MAX_LENGTH_MINUTES }, ENGLISH),
  lengthsTooMany: say(HOURS_REFUSALS.lengthsTooMany, { most: LENGTHS_MOST }, ENGLISH),
  lengthsEndsWrong: HOURS_REFUSALS.lengthsEndsWrong,
  hoursAdded: HOURS_WORDS.hoursAdded,
  hoursAddedMembers: HOURS_WORDS.hoursAddedMembers,
  hoursRemoved: HOURS_TERMS.hoursRemoved,
  hoursChanged: HOURS_TERMS.hoursChanged,
  hoursGone: HOURS_REFUSALS.hoursGone,
  hoursSaved: HOURS_TERMS.hoursSaved,
  dayPast: HOURS_REFUSALS.dayPast,
  dayTooFar: HOURS_REFUSALS.dayTooFar,
  membersNotYetAdd: HOURS_REFUSALS.membersNotYetAdd,
  membersNotYetKeep: HOURS_REFUSALS.membersNotYetKeep,
  offAdded: HOURS_TERMS.offAdded,
  offRemoved: HOURS_WORDS.offRemoved,
  cutSaved: HOURS_TERMS.cutSaved,
  wentWrong: HOURS_REFUSALS.wentWrong,

  // Said by the phone app only.
  paused: HOURS_WORDS.paused,
  wentWrongApp: HOURS_REFUSALS.wentWrongApp,
  touchesMembers: HOURS_REFUSALS.touchesMembers,
  needsAll: HOURS_REFUSALS.needsAll,
  changedMeanwhile: HOURS_REFUSALS.membersChangedMeanwhile,
} as const;

/** "2026-12-21" → "Monday, December 21", by the one writer of plain days (plans/171, part 3, piece 3a): in the reader's language where one is handed in. */
export const dayWords = (day: string, language: Language = ENGLISH) => plainDaySaid(day, "weekdayLong", language);

/** The sentence about her calendar's time zone as an English reader is answered it, for the check script that holds the door against it (scripts/app-calendar-check.ts). */
export const zoneWords = (timeZone: string) => zoneLineSaid(HOURS_WORDS, ZONE_WORDS, timeZone, ENGLISH);
/** One stretch of her week in English, inside the sentences of the step for a cut in hours below. (The list of her hours says it in the reader's language: `hoursLineSaid`, src/lib/home/hours-words.ts.) */
export const hoursLine = (hours: { weekday: number; startMinute: number; endMinute: number }) => `${DAYS[hours.weekday - 1]}, ${clockWords(hours.startMinute)} to ${clockWords(hours.endMinute)}`;

/**
 * The step for a cut in hours: what happens to her members. Its sentences are said in the reader's language since
 * plans/171, part 3, piece 3n: they stand in ./fewer-hours-words.ts (the areas "fewer-hours", "fewer-hours-terms"
 * and "fewer-hours-refusals"), and `cutAnswer` (./cut-answer.ts) fills them for whoever reads. What follows is the
 * same in English under the old names, built on those sentences, for the check scripts that hold the step's
 * English to the letter (scripts/app-calendar-check.ts) and for this file's own test.
 */
export const CUT_WORDS = {
  title: FEWER_HOURS_WORDS.title,
  heading: FEWER_HOURS_WORDS.heading,
  allFit: FEWER_HOURS_WORDS.allFit,
  notAllFit: FEWER_HOURS_WORDS.notAllFit,
  nothingForMembers: FEWER_HOURS_WORDS.nothingForMembers,
  noMembers: FEWER_HOURS_WORDS.noMembers,
  keep: FEWER_HOURS_WORDS.keep,
  less: lessHalves(FEWER_HOURS_TERMS.lessTime).label,
  lessTail: lessHalves(FEWER_HOURS_TERMS.lessTime).tail,
  pauseNow: FEWER_HOURS_WORDS.pauseNow,
  pauseLater: FEWER_HOURS_WORDS.pauseLater,
  openPayment: FEWER_HOURS_TERMS.openPayment,
  after: FEWER_HOURS_TERMS.after,
  save: FEWER_HOURS_WORDS.save,
  savePlain: FEWER_HOURS_WORDS.savePlain,
  cancel: FEWER_HOURS_WORDS.cancel,
  notShorter: FEWER_HOURS_REFUSALS.notShorter,
} as const;

export const cutChange = (removed: { weekday: number; startMinute: number; endMinute: number }, add: { weekday: number; from: string; to: string; membersOnly?: boolean } | undefined) => cutChangeSaid(CUT_ENGLISH, removed, add);
export const cutSetChange = (removed: Array<{ weekday: number; startMinute: number; endMinute: number }>, added: Array<{ weekday: number; startMinute: number; endMinute: number }>) => cutSetChangeSaid(CUT_ENGLISH, removed, added);
export const cutNeeded = (needed: number, hoursAfter: number) => cutNeededSaid(CUT_ENGLISH, needed, hoursAfter);
export const cutOwed = (owed: number) => cutOwedSaid(CUT_ENGLISH, owed);
/** `names`: the people's names, already joined ("Ben, Ann"), or empty. */
export const cutInvitations = (count: number, names: string) => cutInvitationsSaid(CUT_ENGLISH, count, names ? [names] : []);
export const cutMoreOffers = (count: number, names: string) => cutMoreOffersSaid(CUT_ENGLISH, count, names ? [names] : []);
export const cutLeaving = (count: number) => cutLeavingSaid(CUT_ENGLISH, count);
export const cutMember = (name: string, minutes: number) => cutMemberSaid(CUT_ENGLISH, name, minutes);
export const cutOpenOffer = (minutes: number) => cutOpenOfferSaid(CUT_ENGLISH, minutes);
