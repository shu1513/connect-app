/**
 * What "Notify me when a time opens" says to the person who asks for it, on the website and in the phone apps
 * (plans/149-tell-me-when-a-time-opens.md; plans/171-the-app-in-your-language/02-a-customers-way.md, piece 2f):
 * the small week under a host's calendar, what stands in the link's place once he has asked, the short list on his
 * own Following page, and what is said once after saving or stopping.
 *
 * Not here: the link itself (her page's own sentence, ./host-words.ts), what the server refuses with (the area
 * "notify-refusals", src/lib/waits/refusal-words.ts), the row on his home page and the host's own row
 * (./wait-hours.ts, `WAIT_WORDS`), and the message and the email about a time that opened. The names of the days
 * and hours are not here either: the reader's own device writes them (./day-names.ts).
 *
 * Sentences only (the founder's rule: no sentence that explains a rule). The functions that fill one stand below
 * the list.
 *
 * In this folder, importing nothing outside it, because the phone app reads it too.
 */
import { say } from "./say";

export const NOTIFY_WORDS = {
  /** Over the small week: what marking hours on it is for (the founder's wording, 19 December 2026). */
  title: "Notify me when {name} is available at these times",
  /** Under it: the clock the hours are on. The zone's name is one of the area "zones". */
  zone: "Time zone: {zone}",
  save: "Notify me",
  saved: "You'll be notified when a time opens.",
  change: "Change",
  stop: "Stop",
  /** What a screen reader says of "Stop" in a list of several hosts (the phone apps' Following screen): "Stop: Maya". */
  stopFor: "Stop: {name}",
  /** Closes the small week without saving. */
  cancel: "Cancel",
  /** Under the small week, which draws 7 AM to 10 PM at first (plans/150). */
  wholeDay: "Show the whole day",
  fewerHours: "Show fewer hours",
  /** What a screen reader says of one hour of the small week: "Monday 2 PM". The device writes the day and the hour. */
  hour: "{day} {hour}",
  /** On the person's own Following page. */
  listTitle: "Waiting for a time",
  /** Said once after saving or stopping. */
  nowSaved: "Saved.",
  nowStopped: "Stopped.",
  wentWrong: "Something went wrong. Nothing was changed. Please try again.",
} as const;

/** The heading over the small week: "Notify me when Maya is available at these times". */
export function notifyTitleSaid(words: typeof NOTIFY_WORDS, name: string, language: string): string {
  return say(words.title, { name }, language);
}

/** The line that names the clock the hours are on: "Time zone: Pacific Time (Los Angeles)". `zone`: its name, as the reader's language has it. */
export function notifyZoneSaid(words: typeof NOTIFY_WORDS, zone: string, language: string): string {
  return say(words.zone, { zone }, language);
}

/** What a screen reader says of one hour of the small week. `day` and `hour`: as the reader's device writes them. */
export function notifyHourSaid(words: typeof NOTIFY_WORDS, day: string, hour: string, language: string): string {
  return say(words.hour, { day, hour }, language);
}
