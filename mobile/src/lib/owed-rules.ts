/**
 * The plain logic of the app's screens about money a host owes back
 * (plans/45-phone-apps/16b-money-owed-back.md): checking the server's answers before a screen
 * reads them, and choosing what to say after a press of "I think this is wrong". No phone in it,
 * so it can be tested on its own.
 *
 * No rule about money is here: no day, no amount, no state, and not how long an objection must
 * be. The app shows the server's sentences as they come.
 */
import type { AppOwed, AppOwedList, AppPart } from "../../../src/lib/app-door/types";
import type { Answer } from "./api-rules";
import { isUuid } from "./phone-notice-rules";

const isThing = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const isWords = (value: unknown): value is string => typeof value === "string" && value !== "";
const isCount = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0;
// (A part is drawn by what it carries: stressed words where it has "bold", else a moment.)
const isPart = (value: unknown): value is AppPart => typeof value === "string" || (isThing(value) && ("bold" in value ? typeof value.bold === "string" : typeof value.time === "string" && !Number.isNaN(Date.parse(value.time))));
const isSentence = (value: unknown): value is AppPart[] => Array.isArray(value) && value.length > 0 && value.every(isPart);

/** Whether the list on the earnings screen is whole: a heading, and for each entry its number, its sentence and the words of the way to its screen. */
export function isOwedList(value: unknown): value is AppOwedList {
  if (!isThing(value) || !isWords(value.title) || !Array.isArray(value.entries) || value.entries.length === 0) return false;
  return value.entries.every((entry) => isThing(entry) && isUuid(entry.id) && isSentence(entry.words) && isWords(entry.read));
}

/** Whether the server's answer about one take-back is whole. Anything else is treated as not reached. */
export function isOwed(value: unknown): value is AppOwed {
  if (!isThing(value) || !isUuid(value.id) || !isWords(value.title) || !Array.isArray(value.lines) || value.lines.length === 0 || !value.lines.every(isSentence)) return false;
  if (!(value.write === null || isWords(value.write))) return false;
  const { object } = value;
  // The box is only drawn with its label, its button's words and the two lengths.
  return object === null || (isThing(object) && isWords(object.label) && isWords(object.button) && isCount(object.min) && isCount(object.max) && object.min <= object.max);
}

/**
 * What the screen does after a press of "I think this is wrong", once it has read the take-back
 * again. `boxStill`: that reading still offers the box.
 *
 *   - The server took it: its sentence is said, and what she typed is no longer needed.
 *   - The server refused: its own sentence is said as it is, and what she typed stays.
 *   - No answer that can be read came back: the press may or may not have been taken. If the box
 *     is gone, the screen itself now says where things stand, and nothing more is said. If the box
 *     is still there, it was not taken: that Connect could not be reached is said, and what she
 *     typed stays.
 */
export function afterObjecting(answer: Answer<{ said?: unknown }>, boxStill: boolean, unreachable: string): { said: string | null; keepText: boolean } {
  if (answer.ok && isWords(answer.data?.said)) return { said: answer.data.said, keepText: false };
  if (!answer.ok && answer.code !== "unreachable") return { said: answer.message, keepText: true };
  return { said: boxStill ? unreachable : null, keepText: true };
}
