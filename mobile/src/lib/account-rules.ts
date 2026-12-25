/**
 * The plain logic of the app's Account screen (plans/45-phone-apps/18-the-account-page.md):
 * checking the server's answer before a screen reads it, which time zone the list starts on, and
 * what to say after a step. No phone in it, so it can be tested on its own.
 *
 * No rule about an account is here: no length of a name, no list of time zones, no shortest
 * password. The app shows what it is sent, and the server says what is wrong with what was typed.
 */
import type { AppAccount, AppLanguages } from "../../../src/lib/app-door/types";
import { APP_WORDS } from "../../../src/lib/home/app-words";
import type { Answer } from "./api-rules";
import { isPhoto } from "./hosting-rules";
import { isZoneChoices } from "./where-rules";

const isThing = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === "string";
const isWords = (value: unknown): value is string => typeof value === "string" && value !== "";
const isTextOrNull = (value: unknown): value is string | null => value === null || typeof value === "string";
const isLimit = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0;

/** Whether the server's answer for the Account screen is whole. Anything else is treated as not reached. */
export function isAccount(value: unknown): value is AppAccount {
  if (!isThing(value) || !isWords(value.close)) return false;
  const { details, photo, ratings, identity, password, notifications, blocked } = value;

  if (!isThing(details) || !isText(details.title) || !isWords(details.email) || !isText(details.save) || !isThing(details.name) || !isThing(details.zone)) return false;
  if (!isText(details.name.label) || !isText(details.name.value) || !isLimit(details.name.min) || !isLimit(details.name.max)) return false;
  if (!isText(details.zone.label) || !isTextOrNull(details.zone.saved) || !Array.isArray(details.zone.zones) || details.zone.zones.length === 0 || !details.zone.zones.every(isWords) || (details.zone.common !== undefined && !isZoneChoices(details.zone.common))) return false;

  // The photo: either the sentence that it is on the Hosting screens, or the person's own photo part. Never both, never neither.
  if (!isThing(photo) || !isText(photo.title) || !isTextOrNull(photo.open)) return false;
  if (photo.own === null ? !isWords(photo.onHosting) : photo.onHosting !== null || !isPhoto(photo.own)) return false;

  if (!isThing(ratings) || !isText(ratings.title) || !isText(ratings.words) || !Array.isArray(ratings.lines) || !ratings.lines.every(isWords)) return false;
  if (!isThing(identity) || !isText(identity.title) || typeof identity.confirmed !== "boolean" || !isWords(identity.words) || !isTextOrNull(identity.button) || !isText(identity.small)) return false;

  // The password form is only drawn with everything it needs: both labels, both limits, its button and its three sentences.
  if (!isThing(password) || !isText(password.title) || !isWords(password.current) || !isWords(password.next) || !isLimit(password.min) || !isLimit(password.max) || password.max < password.min) return false;
  if (!isWords(password.button) || !isWords(password.wrong) || !isWords(password.changed) || !isWords(password.notKnown)) return false;

  if (!isThing(notifications) || !isText(notifications.title) || !isText(notifications.words) || !isText(notifications.save) || !isThing(notifications.reminders)) return false;
  if (!isWords(notifications.reminders.label) || !isText(notifications.reminders.also) || typeof notifications.reminders.on !== "boolean") return false;
  // The second switch (plans/145, part 1): a server from before it sends none. One that is sent must be whole.
  if (notifications.calendar !== undefined && (!isThing(notifications.calendar) || !isWords(notifications.calendar.label) || typeof notifications.calendar.on !== "boolean")) return false;

  // "My calendar" (plans/145, part 3): a server from before it, or one where connecting is not open for this
  // person, sends none. One that is sent must be whole.
  if (value.yourCalendar !== undefined && !isYourCalendar(value.yourCalendar)) return false;

  // The "Language" row (plans/171): sent only while there is a language to choose. One that is sent must be whole.
  if (value.language !== undefined && (!isThing(value.language) || !isWords(value.language.title) || !isWords(value.language.name) || !isWords(value.language.change))) return false;

  if (!isThing(blocked) || !isText(blocked.title) || !isTextOrNull(blocked.none) || !isWords(blocked.unblock) || !Array.isArray(blocked.list)) return false;
  return blocked.list.every((one) => isThing(one) && isWords(one.id) && isText(one.name));
}

/**
 * Whether the answer for the "Language" screen is whole (plans/171): the screen's name, and at least one
 * language, each with its code ("de", "pt-BR", "zh-Hans") and its own name, none twice, and at most one marked
 * as the one in effect.
 */
export function isLanguages(value: unknown): value is AppLanguages {
  if (!isThing(value) || !isWords(value.title) || !Array.isArray(value.languages) || value.languages.length === 0) return false;
  const whole = value.languages.every((one) => isThing(one) && typeof one.code === "string" && /^[a-z]{2}(-[A-Za-z]{2,4})?$/.test(one.code) && isWords(one.name) && typeof one.chosen === "boolean");
  return whole && new Set(value.languages.map((one) => one.code)).size === value.languages.length && value.languages.filter((one) => one.chosen).length <= 1;
}

/** The language a choice put in effect, from the answer to that choice; null when the answer does not say one. */
export function languageChosen(data: unknown): string | null {
  return isThing(data) && typeof data.language === "string" && /^[a-z]{2}(-[A-Za-z]{2,4})?$/.test(data.language) ? data.language : null;
}

/** "My calendar" as the server sent it: a title, a line or none, a button's words or none, "Unlink" with its question or none. */
function isYourCalendar(value: unknown): value is NonNullable<AppAccount["yourCalendar"]> {
  if (!isThing(value) || !isWords(value.title) || !isWords(value.notOpened)) return false;
  if ((value.line !== null && !isWords(value.line)) || (value.connect !== null && !isWords(value.connect))) return false;
  // Outlook's button (plans/145, part 4): a server from before it sends none. One that is sent must be whole.
  if (value.outlook !== undefined && (!isThing(value.outlook) || (value.outlook.connect !== null && !isWords(value.outlook.connect)) || !isWords(value.outlook.notOpened))) return false;
  // Apple's Calendar (plans/145, part 5): the same shape as Outlook's.
  if (value.apple !== undefined && (!isThing(value.apple) || (value.apple.connect !== null && !isWords(value.apple.connect)) || !isWords(value.apple.notOpened))) return false;
  return value.unlink === null || (isThing(value.unlink) && isWords(value.unlink.label) && isWords(value.unlink.ask));
}

/**
 * The answer to "Subscribe in Apple Calendar" (plans/145, part 5): the address of the person's own list, for the
 * phone to open, which hands it to its Calendar. Null for anything else. It must begin with "webcal" (the one
 * kind an iPhone knows; its Calendar fetches it over the safe web), be on our own server (`server`: the address
 * the app itself talks to) and be the list's address and nothing else. The app hands the phone no other address
 * for this, whatever the server's answer says.
 */
export function subscribeStart(data: unknown, server: string): string | null {
  if (!isThing(data) || typeof data.url !== "string") return null;
  const found = /^webcal:\/\/([^/?#@\s]+)\/api\/calendar\/feed\/[A-Za-z0-9_-]{43}$/.exec(data.url);
  const ours = /^https?:\/\/([^/?#@\s]+)$/.exec(server);
  return found && ours && found[1].toLowerCase() === ours[1].toLowerCase() ? data.url : null;
}

/** The two calendars a person can connect from the app, with the service's own sign-in page and the app's address for each. */
export const CALENDAR_WAYS = {
  google: { host: "accounts.google.com", door: "/api/app/account/google-calendar" },
  outlook: { host: "login.microsoftonline.com", door: "/api/app/account/outlook-calendar" },
} as const;
export type CalendarWay = keyof typeof CALENDAR_WAYS;

/**
 * The answer to "Connect Google Calendar" or "Connect Outlook" (plans/145, parts 3 and 4): the service's own page
 * for the app to open, and the try to ask about afterwards. Null for anything else. The page must be that
 * service's own sign-in page: locked (`https`), on the service's own name for it, with no name and password in
 * the address. The app opens no other page for this, whatever the server's answer says.
 */
export function calendarStart(data: unknown, way: CalendarWay = "google"): { url: string; tryId: string } | null {
  if (!isThing(data) || !isWords(data.url) || !isWords(data.tryId)) return null;
  try {
    const url = new URL(data.url);
    return url.protocol === "https:" && url.hostname === CALENDAR_WAYS[way].host && !url.username && !url.password ? { url: data.url, tryId: data.tryId } : null;
  } catch {
    return null;
  }
}

/**
 * The time zone the list starts on: the saved one; for an account with none, the phone's own if
 * the server accepts it, and otherwise New York, as the website's list does.
 */
export function startZone(saved: string | null, phone: string | null, accepted: readonly string[]): string {
  if (saved && accepted.includes(saved)) return saved;
  return phone && accepted.includes(phone) ? phone : "America/New_York";
}

/**
 * Said when a step's answer cannot be read, or never came: it may have been done or not. In English: the app's own
 * sentence (the area "app"), for where no other is handed in, and for the tests. The screen hands in the same
 * sentence in the language in effect (plans/171, part 4, piece 4a).
 */
export const NOT_KNOWN: string = APP_WORDS.notKnown;

/**
 * What the screen says after a step. The server's own sentence when it answered: what was done, or
 * why it was refused. When no answer came back, or one that cannot be read, the step may or may
 * not have been taken: said as that (`notKnown`, in the reader's language), never as done and never as "try again".
 */
export function saidAfterStep(answer: Answer<{ said?: unknown }>, notKnown: string = NOT_KNOWN): string {
  if (answer.ok) return isWords(answer.data?.said) ? answer.data.said : notKnown;
  return answer.code === "unreachable" ? notKnown : answer.message;
}
