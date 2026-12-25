/**
 * What the WEBSITE's calendar of a host's hours is handed to say everything with
 * (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3m).
 *
 * No sentence stands here. The calendar's own are the area "hours-grid" (src/lib/home/hours-grid-words.ts); the
 * labels it shares with the page "Available hours" are that page's (the area "hours"); and the one sentence about
 * memberships, what "Members only" hours are booked with, is the area "hours-terms", which only the server says
 * (the phone apps are sent it only while memberships are fully on for them, so it is in no area the apps carry).
 * This file is outside the folders the apps' bundler reads, and no file of the door imports it.
 */
import { CARDS_WORDS } from "@/lib/home/cards-words";
import { HOME_CALENDAR_WORDS } from "@/lib/home/home-calendar-words";
import { GRID_ENGLISH, gridZoneWords, HOURS_GRID_WORDS, type HoursGridWords } from "@/lib/home/hours-grid-words";
import { HOURS_WORDS, type HoursWords } from "@/lib/home/hours-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { LIST_WORDS, type ListSentences } from "@/lib/home/list-words";
import { NOTIFY_WORDS } from "@/lib/home/notify-words";
import { SIGN_IN_WORDS } from "@/lib/home/sign-in-words";
import { TIME_WORDS, type TimeWords } from "@/lib/home/time-words";
import { ZONE_WORDS } from "@/lib/home/zone-list";
import { HOURS_TERMS } from "./hours-terms";

/** The labels the calendar says from the area "hours", where the page "Available hours" says them too. */
export type HoursGridLabels = Pick<HoursWords, "membersOnly" | "change" | "day" | "from" | "to" | "addHours" | "midnight" | "offTitle" | "hoursLine">;

/**
 * What the website's calendar is handed by the page that draws it: the calendar runs in the browser, which holds
 * no translations. Its own area, "midnight", the line that names its clock already filled, and the sentences of
 * other areas it says too (each stands once: the labels of "Available hours" are that page's, the line about
 * "Members only" hours is the area "hours-terms", "Today", the arrows and "Close" are the home calendar's, "Cancel"
 * is the small week's of "Notify me", "Remove" is the saved cards', "Saving…" is the sign-in pages', and the comma
 * between the stretches of a list is the lists').
 */
export type HoursGridSaid = {
  language: Language;
  words: HoursGridWords;
  hours: HoursGridLabels;
  /** Under "Who can book", once "Members only" is chosen for hours of every week. */
  membersHint: string;
  time: Pick<TimeWords, "midnight">;
  /** "Times are in your calendar's time zone (…)." */
  zone: string;
  today: string;
  weekBefore: string;
  weekAfter: string;
  threeBefore: string;
  threeAfter: string;
  close: string;
  cancel: string;
  remove: string;
  saving: string;
  list: Pick<ListSentences, "start" | "middle">;
};

/** The same from each area's sentences as a reader gets them. `timeZone`: the clock her calendar runs on. */
export function hoursGridSaidOf(
  areas: {
    grid: HoursGridWords;
    hours: HoursGridLabels;
    terms: Pick<typeof HOURS_TERMS, "membersHint">;
    time: Pick<TimeWords, "midnight">;
    zones: typeof ZONE_WORDS;
    calendar: Pick<typeof HOME_CALENDAR_WORDS, "today" | "weekBefore" | "weekAfter" | "threeBefore" | "threeAfter" | "close">;
    signIn: Pick<typeof SIGN_IN_WORDS, "saving">;
    notify: Pick<typeof NOTIFY_WORDS, "cancel">;
    cards: Pick<typeof CARDS_WORDS, "remove">;
    lists: Pick<ListSentences, "start" | "middle">;
  },
  timeZone: string,
  language: Language,
): HoursGridSaid {
  return {
    language,
    words: areas.grid,
    hours: areas.hours,
    membersHint: areas.terms.membersHint,
    time: areas.time,
    zone: gridZoneWords(timeZone, areas.zones, { ...GRID_ENGLISH, words: areas.grid, time: areas.time, language }),
    today: areas.calendar.today,
    weekBefore: areas.calendar.weekBefore,
    weekAfter: areas.calendar.weekAfter,
    threeBefore: areas.calendar.threeBefore,
    threeAfter: areas.calendar.threeAfter,
    close: areas.calendar.close,
    cancel: areas.notify.cancel,
    remove: areas.cards.remove,
    saving: areas.signIn.saving,
    list: { start: areas.lists.start, middle: areas.lists.middle },
  };
}

/** English: what the calendar said before there were languages. Every page hands the calendar its words now (`hoursGridSaid`); the tests hold the English against this. */
export function hoursGridEnglish(timeZone: string): HoursGridSaid {
  return hoursGridSaidOf({ grid: HOURS_GRID_WORDS, hours: HOURS_WORDS, terms: HOURS_TERMS, time: TIME_WORDS, zones: ZONE_WORDS, calendar: HOME_CALENDAR_WORDS, signIn: SIGN_IN_WORDS, notify: NOTIFY_WORDS, cards: CARDS_WORDS, lists: LIST_WORDS }, timeZone, ENGLISH);
}
