/**
 * Inviting a person, as sentences (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3o; the area
 * "invite"). Two things a host does with the same word:
 *
 * - the invitation after a request (plans/155-away-pause-invitation-and-note.md, part 2): she offers her free times
 *   to a person whose request to her ended without a call. "Earlier requests" on her list, the form's title and
 *   hint, and what the invited person reads. Everything else that form says is the proposal's own (the area
 *   "proposal");
 * - "Add time, then invite" (plans/163-add-time-then-invite.md): she invites a person to her membership and her
 *   hours have no room for one more member, so the box "Invite Sam" holds the calendar of her hours.
 *
 * Sentences only. `{name}`, `{host}`: a person's name. "<when></when>": a moment the reader's own device writes.
 * The functions that pick and fill one are under the object.
 *
 * Not here, because each stands once: "Choose a time" (the area "move-call"), "Close" (the area "home-calendar"),
 * "Stay" (the area "propose-form"), "Leave" (the area "room"). What inviting is refused with is the server's to say
 * (the area "invite-refusals"). The line of the message that tells the person is written in that person's language
 * by the server (the area "times-email", src/lib/booking/times-email-words.ts).
 *
 * In this folder, importing only from it, because the phone app reads it too (mobile/metro.config.js).
 */
import { sentenceLanguage } from "./day-names";
import { ENGLISH, type Language } from "./languages";
import { say } from "./say";
import { moreSaid, TIME_WORDS, type TimeWords } from "./time-words";

export const INVITE_PAGE_WORDS = {
  // --- After a request that ended without a call
  /** On the host's requests page, over the people she can invite. */
  listTitle: "Earlier requests",
  /** The time the person had asked for. */
  askedFor: "Asked for <when></when>",
  button: "Invite",
  /** The title of the form's box (website) and screen (apps); and of the box "Invite Sam" with the calendar of her hours. */
  title: "Invite {name}",
  /** Under "Send to …". `hours`: how long the person has to choose. */
  hint: "They have {hours, plural, one {# hour} other {# hours}} to choose a time, and the call is then booked without another step from you.",
  sent: "Sent. They were told which times they can choose from.",
  // To the person: the page's title, the row on the home page, and the line on the ended request in the apps.
  chooseTitle: "{host} invites you to a {minutes, plural, one {#-minute} other {#-minute}} call:",
  homeLine: "Invites you to a call.",
  theirs: "{host} invites you to a call.",

  // --- "Add time, then invite": the box with the calendar of her hours
  /** The one line over the calendar, while something is missing (the founder's words, 22 December 2026). `more`: "2 more hours and 30 minutes". */
  hoursLine: "To invite {name}, add {more} to your week.",
  hoursSend: "Save and invite {name}",
  /** Asked in the phone apps before the screen is left with time that was marked and not sent. */
  leave: "Leave without inviting?",
  leaveAsk: "The time you marked will be lost.",
  /** In the phone apps, when the answer never came or cannot be read: she may be invited or not. */
  notKnown: "We could not tell whether that was done. Go back and look at what the screen shows before you try again.",
} as const;

export type InviteWords = typeof INVITE_PAGE_WORDS;

/**
 * What the calendar of her hours needs to say its two lines in the box "Invite Sam": the two sentences, how a
 * stretch of time is said (the area "time"), and the reader's language. Plain data, so a page can hand it to the
 * calendar, which runs in the browser.
 */
export type InviteHoursSaid = { words: Pick<InviteWords, "hoursLine" | "hoursSend">; time: Pick<TimeWords, "moreMinutes" | "moreHours" | "moreHoursMinutes">; language: Language };

/** "Invite Sam". */
export function inviteTitleSaid(words: Pick<InviteWords, "title">, name: string, language: string): string {
  return say(words.title, { name }, language);
}

/** "They have 24 hours to choose a time, …". */
export function inviteHintSaid(words: Pick<InviteWords, "hint">, hours: number, language: string): string {
  return say(words.hint, { hours }, language);
}

/** "Hanna invites you to a 30-minute call:". */
export function inviteChooseTitleSaid(words: Pick<InviteWords, "chooseTitle">, hostName: string, minutes: number, language: string): string {
  return say(words.chooseTitle, { host: hostName, minutes }, language);
}

/** "Save and invite Sam". */
export function inviteSendSaid(words: Pick<InviteWords, "hoursSend">, name: string, language: string): string {
  return say(words.hoursSend, { name }, language);
}

/**
 * "To invite Sam, add 2 more hours and 30 minutes to your week." How much more follows the sentence: while it still
 * waits in English for its translation, the stretch of time is English too (`sentenceLanguage`), so nobody reads a
 * sentence that is half one language and half another.
 */
export function inviteLineSaid(words: Pick<InviteWords, "hoursLine">, time: Pick<TimeWords, "moreMinutes" | "moreHours" | "moreHoursMinutes">, name: string, missingMinutes: number, language: Language): string {
  const inside = sentenceLanguage(words.hoursLine, INVITE_PAGE_WORDS.hoursLine, language);
  return say(words.hoursLine, { name, more: moreSaid(inside === ENGLISH ? TIME_WORDS : time, missingMinutes, inside) }, language);
}
