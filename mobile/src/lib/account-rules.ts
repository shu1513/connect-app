/**
 * The plain logic of the app's Account screen (plans/45-phone-apps/18-the-account-page.md):
 * checking the server's answer before a screen reads it, which time zone the list starts on, and
 * what to say after a step. No phone in it, so it can be tested on its own.
 *
 * No rule about an account is here: no length of a name, no list of time zones, no shortest
 * password. The app shows what it is sent, and the server says what is wrong with what was typed.
 */
import type { AppAccount } from "../../../src/lib/app-door/types";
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

  if (!isThing(blocked) || !isText(blocked.title) || !isTextOrNull(blocked.none) || !isWords(blocked.unblock) || !Array.isArray(blocked.list)) return false;
  return blocked.list.every((one) => isThing(one) && isWords(one.id) && isText(one.name));
}

/**
 * The time zone the list starts on: the saved one; for an account with none, the phone's own if
 * the server accepts it, and otherwise New York, as the website's list does.
 */
export function startZone(saved: string | null, phone: string | null, accepted: readonly string[]): string {
  if (saved && accepted.includes(saved)) return saved;
  return phone && accepted.includes(phone) ? phone : "America/New_York";
}

/** Said when a step's answer cannot be read, or never came: it may have been done or not. */
export const NOT_KNOWN = "We could not tell whether that was saved. Look at what the screen shows now.";

/**
 * What the screen says after a step. The server's own sentence when it answered: what was done, or
 * why it was refused. When no answer came back, or one that cannot be read, the step may or may
 * not have been taken: said as that, never as done and never as "try again".
 */
export function saidAfterStep(answer: Answer<{ said?: unknown }>): string {
  if (answer.ok) return isWords(answer.data?.said) ? answer.data.said : NOT_KNOWN;
  return answer.code === "unreachable" ? NOT_KNOWN : answer.message;
}
