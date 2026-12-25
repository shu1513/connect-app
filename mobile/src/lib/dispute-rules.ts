/**
 * The plain logic of the app's screens about a host's bank disputes
 * (plans/45-phone-apps/16c-a-bank-disputes-page.md): checking the server's answers before a screen
 * reads them, and choosing what to say after a press of "Fight it" or "Give the money back". No
 * phone in it, so it can be tested on its own.
 *
 * No rule about a dispute is here: no deadline, no state, and not whether she may still choose.
 * The app shows the server's sentences as they come, and the two buttons only while the server
 * sends them.
 */
import type { AppDispute, AppDisputeLink, AppDisputeList, AppPart } from "../../../src/lib/app-door/types";
import { isLanguage, writtenLocaleOf, type Language } from "../../../src/lib/home/languages";
import type { Answer } from "./api-rules";
import { isDisputeId, isUuid } from "./phone-notice-rules";

const isThing = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === "object" && !Array.isArray(value);
const isWords = (value: unknown): value is string => typeof value === "string" && value !== "";
// (A part is drawn by what it carries: stressed words where it has "bold", else a moment.)
const isPart = (value: unknown): value is AppPart => typeof value === "string" || (isThing(value) && ("bold" in value ? typeof value.bold === "string" : typeof value.time === "string" && !Number.isNaN(Date.parse(value.time))));
const isSentence = (value: unknown): value is AppPart[] => Array.isArray(value) && value.length > 0 && value.every(isPart);

/** A dispute's number as a screen's address may carry it, or an empty text for anything that is not one. */
export function sameDisputeId(value: unknown): string {
  return isDisputeId(value) ? value : "";
}

/** Whether a way to a dispute's screen is whole: the dispute's number, and the words of the way there. */
export function isDisputeLink(value: unknown): value is AppDisputeLink {
  return isThing(value) && isDisputeId(value.id) && isWords(value.read);
}

/** Whether the list on the earnings screen is whole: a heading, and for each entry its number, its opening sentence, its amount and where it stands. */
export function isDisputeList(value: unknown): value is AppDisputeList {
  if (!isThing(value) || !isWords(value.title) || !Array.isArray(value.entries) || value.entries.length === 0) return false;
  return value.entries.every((entry) => isThing(entry) && isDisputeId(entry.id) && isWords(entry.about) && isWords(entry.amount) && isWords(entry.where) && (entry.line === undefined || isWords(entry.line)));
}

/** Whether the server's answer about one dispute is whole. Anything else is treated as not reached. */
export function isDispute(value: unknown): value is AppDispute {
  if (!isThing(value) || !isDisputeId(value.id) || !isWords(value.title) || !isWords(value.about) || !isWords(value.write)) return false;
  if (!Array.isArray(value.facts) || value.facts.length === 0 || !value.facts.every((fact) => isThing(fact) && isWords(fact.label) && isSentence(fact.words))) return false;
  if (!Array.isArray(value.answered) || !value.answered.every(isSentence)) return false;
  // A paragraph with the word that leads to her earnings: the word and what stands after it. One that begins with that word carries it as `linkFirst`, beside the whole paragraph in plain words.
  const isLink = (link: unknown) => isThing(link) && isWords(link.link) && typeof link.after === "string";
  if (!Array.isArray(value.means) || !value.means.every((line) => isThing(line) && isWords(line.words) && (line.earnings === null || isLink(line.earnings)) && (line.linkFirst === undefined || isLink(line.linkFirst)))) return false;
  const { choose, takeBacks } = value;
  // The buttons are only drawn with everything they need: the heading, the sentence with the moment, and for each choice its button's words and its paragraph.
  if (choose !== null) {
    if (!isThing(choose) || !isWords(choose.title) || !isSentence(choose.words) || !isWords(choose.no) || !Array.isArray(choose.options)) return false;
    const options: unknown[] = choose.options;
    if (!options.every((option) => isThing(option) && isWords(option.label) && isWords(option.words))) return false;
    // Exactly the two choices, one of each: half a panel, or the same button twice, is not drawn.
    if (options.length !== 2 || !["fight", "give_back"].every((choice) => options.filter((option) => isThing(option) && option.choice === choice).length === 1)) return false;
  }
  if (takeBacks === null) return true;
  if (!isThing(takeBacks) || !isWords(takeBacks.title) || !isWords(takeBacks.words) || !Array.isArray(takeBacks.entries) || takeBacks.entries.length === 0) return false;
  return takeBacks.entries.every((entry) => isThing(entry) && isUuid(entry.id) && isWords(entry.amount) && isWords(entry.read));
}

/**
 * The home screen's line about a dispute that waits for her choice, as plain words. `when` writes a moment out in the
 * phone's own time. A moment that names the language of its sentence (`written`) is written that way: a sentence that
 * still waits for its translation is English, and keeps an English date on a phone that reads another language.
 * `language`: the language in effect; `own`: how the app writes a date right now (`dateLocaleNow`). A moment from a
 * server of before, which names no language, is written the app's own way as always.
 */
export function homeDisputeSaid(parts: readonly AppPart[], language: Language, own: string | undefined, when: (iso: string, locale?: string) => string): string {
  return parts.map((part) => (typeof part === "string" ? part : "bold" in part ? part.bold : isLanguage(part.written) ? when(part.time, writtenLocaleOf(part.written, language, own)) : when(part.time))).join("");
}

/**
 * What the screen says after a press of one of the two buttons, once it has tried to read the
 * dispute again. `reread`: that reading still offers the buttons, no longer offers them, or did
 * not reach Connect.
 *
 * Whenever that reading did not reach Connect, the screen takes the old buttons down, whatever
 * the press answered, and offers to try reading again: this choice cannot be changed, so buttons
 * that may no longer be true are never left standing. That is the screen's own step; this only
 * chooses the words.
 *
 *   - The server saved the choice: its sentence is said.
 *   - The server refused: its own sentence is said as it is.
 *   - No answer that can be read came back: the choice may or may not have been saved. If the
 *     reading still offers the buttons, that Connect could not be reached is said. Otherwise
 *     nothing more is said: either the screen itself now says what was chosen, or it says that
 *     Connect cannot be reached and offers to try again.
 */
export function afterChoosing(answer: Answer<{ said?: unknown }>, reread: "buttons" | "no buttons" | "not reached", unreachable: string): string | null {
  if (answer.ok && isWords(answer.data?.said)) return answer.data.said;
  if (!answer.ok && answer.code !== "unreachable") return answer.message;
  return reread === "buttons" ? unreachable : null;
}
