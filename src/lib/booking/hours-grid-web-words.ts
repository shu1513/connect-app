/**
 * What only the WEBSITE's calendar of a host's hours says, and what that calendar is handed to say everything
 * else with (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3m).
 *
 * The two sentences here are about memberships: what "Members only" hours are booked with, and a label in the
 * step "Fewer hours: what happens to my members". The phone apps say neither themselves (the server sends them a
 * hint only while memberships are fully on for the apps), so they stand in an area the apps do not carry: this
 * file is outside the folders the apps' bundler reads, and no file of the door imports it.
 *
 * Sentences only. The calendar's other sentences are the area "hours-grid" (src/lib/home/hours-grid-words.ts).
 */
import { CARDS_WORDS } from "@/lib/home/cards-words";
import { HOME_CALENDAR_WORDS } from "@/lib/home/home-calendar-words";
import { GRID_ENGLISH, gridZoneWords, HOURS_GRID_WORDS, type HoursGridWords } from "@/lib/home/hours-grid-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { LIST_WORDS, type ListSentences } from "@/lib/home/list-words";
import { NOTIFY_WORDS } from "@/lib/home/notify-words";
import { SIGN_IN_WORDS } from "@/lib/home/sign-in-words";
import { TIME_WORDS, type TimeWords } from "@/lib/home/time-words";
import { ZONE_WORDS } from "@/lib/home/zone-list";

export const HOURS_GRID_WEB_WORDS = {
  /** Under "Who can book", once "Members only" is chosen for hours of every week. */
  membersHint: 'Hours marked "Members only" can be booked by your members with their membership time, and by nobody else. They count toward the room you have for members like any other hours.',
  /** What a screen reader says of the list of smaller times, in the step for her members when her week gets shorter. */
  smallerTime: "The smaller time to offer",
} as const;
export type HoursGridWebWords = typeof HOURS_GRID_WEB_WORDS;

/**
 * What the website's calendar is handed by the page that draws it: the calendar runs in the browser, which holds
 * no translations. Its own two areas, "midnight", the line that names its clock already filled, and the few
 * sentences of other areas it says too (each stands once: "Today", the arrows and "Close" are the home calendar's,
 * "Cancel" is the small week's of "Notify me", "Remove" is the saved cards', "Saving…" is the sign-in pages', and
 * the comma between the stretches of a list is the lists').
 */
export type HoursGridSaid = {
  language: Language;
  words: HoursGridWords;
  web: HoursGridWebWords;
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
    web: HoursGridWebWords;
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
    web: areas.web,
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

/** English, for a place that hands the calendar nothing: what it said before there were languages. */
export function hoursGridEnglish(timeZone: string): HoursGridSaid {
  return hoursGridSaidOf({ grid: HOURS_GRID_WORDS, web: HOURS_GRID_WEB_WORDS, time: TIME_WORDS, zones: ZONE_WORDS, calendar: HOME_CALENDAR_WORDS, signIn: SIGN_IN_WORDS, notify: NOTIFY_WORDS, cards: CARDS_WORDS, lists: LIST_WORDS }, timeZone, ENGLISH);
}
